package np.com.siwakotiutsav.mlbyutsav;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import android.util.Log;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsKokoroModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig;

import org.apache.commons.compress.archivers.tar.TarArchiveEntry;
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream;
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorInputStream;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "SherpaTts")
public class SherpaTtsPlugin extends Plugin {
    private static final String TAG = "SherpaTtsPlugin";
    private static final String PREFS_NAME = "ml_by_utsav_sherpa_prefs";
    private static final String KEY_ACTIVE_MODEL = "active_model_id";

    // Static singleton keeps the loaded Sherpa-ONNX model warm across Activity lifecycle / lesson switches
    private static final Object TTS_LOCK = new Object();
    private static OfflineTts warmTtsInstance = null;
    private static String warmModelId = null;
    private static String warmEngineLabel = "Fallback TTS";
    private static long lastWarmLoadMs = 0L;

    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService ttsExecutor = Executors.newSingleThreadExecutor();

    private File getModelsRoot() {
        File dir = new File(getContext().getFilesDir(), "sherpa_models");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private File getCacheRoot() {
        File dir = new File(getContext().getFilesDir(), "sherpa_audio_cache");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    private SharedPreferences getPrefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private long computeDirectorySize(File file) {
        if (file == null || !file.exists()) return 0L;
        if (file.isFile()) return file.length();
        long total = 0L;
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) {
                total += computeDirectorySize(child);
            }
        }
        return total;
    }

    private void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File c : children) {
                    deleteRecursive(c);
                }
            }
        }
        file.delete();
    }

    private File findFileRecursive(File dir, String exactName, String suffix) {
        if (dir == null || !dir.exists()) return null;
        File[] files = dir.listFiles();
        if (files == null) return null;
        for (File f : files) {
            if (f.isFile()) {
                if (exactName != null && f.getName().equals(exactName)) return f;
                if (suffix != null && f.getName().endsWith(suffix)) return f;
            }
        }
        for (File f : files) {
            if (f.isDirectory()) {
                File found = findFileRecursive(f, exactName, suffix);
                if (found != null) return found;
            }
        }
        return null;
    }

    private File findDirRecursive(File dir, String exactDirName) {
        if (dir == null || !dir.exists()) return null;
        File[] files = dir.listFiles();
        if (files == null) return null;
        for (File f : files) {
            if (f.isDirectory()) {
                if (f.getName().equals(exactDirName)) return f;
                File nested = findDirRecursive(f, exactDirName);
                if (nested != null) return nested;
            }
        }
        return null;
    }

    private void writeTextFile(File target, String content) throws IOException {
        try (FileOutputStream fos = new FileOutputStream(target)) {
            fos.write(content.getBytes(StandardCharsets.UTF_8));
        }
    }

    private String readTextFile(File target) {
        if (!target.exists()) return null;
        try (FileInputStream fis = new FileInputStream(target);
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = fis.read(buf)) > 0) {
                baos.write(buf, 0, n);
            }
            return baos.toString("UTF-8");
        } catch (IOException e) {
            return null;
        }
    }

    private byte[] readBytes(File target) throws IOException {
        try (FileInputStream fis = new FileInputStream(target);
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = fis.read(buf)) > 0) {
                baos.write(buf, 0, n);
            }
            return baos.toByteArray();
        }
    }

    private String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return String.valueOf(input.hashCode());
        }
    }

    private String sanitizeKeyPart(String raw) {
        if (raw == null || raw.isEmpty()) return "global";
        return raw.replaceAll("[^a-zA-Z0-9_-]", "_");
    }

    private File getCacheFile(String lessonId, String modelId, int speakerId, float speed, String text) {
        String sentenceHash = sha256Hex(speakerId + "|" + String.format("%.2f", speed) + "|" + text.trim())
                .substring(0, 24);
        String name = sanitizeKeyPart(lessonId) + "__" + sanitizeKeyPart(modelId) + "__" + sentenceHash + ".wav";
        return new File(getCacheRoot(), name);
    }

    private static void releaseWarmTts() {
        synchronized (TTS_LOCK) {
            if (warmTtsInstance != null) {
                try {
                    warmTtsInstance.release();
                } catch (Throwable ignored) {
                }
                warmTtsInstance = null;
            }
            warmModelId = null;
        }
    }

    private OfflineTts ensureModelLoaded(String modelId) throws Exception {
        synchronized (TTS_LOCK) {
            if (warmTtsInstance != null && modelId.equals(warmModelId)) {
                return warmTtsInstance;
            }
            releaseWarmTts();

            long t0 = System.currentTimeMillis();
            File modelDir = new File(getModelsRoot(), modelId);
            if (!modelDir.exists()) {
                throw new IllegalStateException("Voice model not installed: " + modelId);
            }

            String engineType = "vits";
            String displayName = modelId;
            File metaFile = new File(modelDir, "model-meta.json");
            String metaRaw = readTextFile(metaFile);
            if (metaRaw != null) {
                try {
                    JSONObject meta = new JSONObject(metaRaw);
                    engineType = meta.optString("engineType", engineType);
                    displayName = meta.optString("displayName", displayName);
                } catch (Exception ignored) {
                }
            }

            File onnxFile = findFileRecursive(modelDir, "model.int8.onnx", null);
            if (onnxFile == null) {
                onnxFile = findFileRecursive(modelDir, "model.onnx", null);
            }
            if (onnxFile == null) {
                onnxFile = findFileRecursive(modelDir, null, ".onnx");
            }
            File tokensFile = findFileRecursive(modelDir, "tokens.txt", null);
            File voicesFile = findFileRecursive(modelDir, "voices.bin", null);
            File espeakDir = findDirRecursive(modelDir, "espeak-ng-data");
            File lexiconFile = findFileRecursive(modelDir, "lexicon.txt", null);
            if (lexiconFile == null) {
                lexiconFile = findFileRecursive(modelDir, "lexicon-us-en.txt", null);
            }

            if (onnxFile == null || tokensFile == null) {
                throw new IllegalStateException("Model directory is missing .onnx or tokens.txt");
            }

            OfflineTtsModelConfig modelConfig = new OfflineTtsModelConfig();
            int threads = Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors()));
            modelConfig.setNumThreads(threads);
            modelConfig.setDebug(false);
            modelConfig.setProvider("cpu");

            if ("kokoro".equalsIgnoreCase(engineType) || voicesFile != null) {
                OfflineTtsKokoroModelConfig kokoro = new OfflineTtsKokoroModelConfig();
                kokoro.setModel(onnxFile.getAbsolutePath());
                kokoro.setTokens(tokensFile.getAbsolutePath());
                if (voicesFile != null) {
                    kokoro.setVoices(voicesFile.getAbsolutePath());
                }
                if (espeakDir != null) {
                    kokoro.setDataDir(espeakDir.getAbsolutePath());
                }
                if (lexiconFile != null) {
                    kokoro.setLexicon(lexiconFile.getAbsolutePath());
                }
                kokoro.setLang("en");
                kokoro.setLengthScale(1.0f);
                modelConfig.setKokoro(kokoro);
                warmEngineLabel = "Sherpa-ONNX: " + displayName;
            } else {
                OfflineTtsVitsModelConfig vits = new OfflineTtsVitsModelConfig();
                vits.setModel(onnxFile.getAbsolutePath());
                vits.setTokens(tokensFile.getAbsolutePath());
                if (espeakDir != null) {
                    vits.setDataDir(espeakDir.getAbsolutePath());
                }
                if (lexiconFile != null) {
                    vits.setLexicon(lexiconFile.getAbsolutePath());
                }
                vits.setNoiseScale(0.667f);
                vits.setNoiseScaleW(0.8f);
                vits.setLengthScale(1.0f);
                modelConfig.setVits(vits);
                warmEngineLabel = "Sherpa-ONNX: " + displayName;
            }

            OfflineTtsConfig config = new OfflineTtsConfig();
            config.setModel(modelConfig);
            config.setMaxNumSentences(1);
            config.setSilenceScale(0.18f);

            warmTtsInstance = new OfflineTts(null, config);
            warmModelId = modelId;
            lastWarmLoadMs = System.currentTimeMillis() - t0;
            return warmTtsInstance;
        }
    }

    @PluginMethod
    public void warmUpModel(PluginCall call) {
        String requestedModelId = call.getString("modelId");
        String modelId = (requestedModelId != null && !requestedModelId.isEmpty())
                ? requestedModelId
                : getPrefs().getString(KEY_ACTIVE_MODEL, null);

        if (modelId == null || modelId.isEmpty()) {
            JSObject res = new JSObject();
            res.put("warmed", false);
            call.resolve(res);
            return;
        }

        ttsExecutor.execute(() -> {
            try {
                boolean wasAlreadyWarm = modelId.equals(warmModelId) && warmTtsInstance != null;
                ensureModelLoaded(modelId);
                JSObject res = new JSObject();
                res.put("warmed", true);
                res.put("modelId", modelId);
                res.put("alreadyWarm", wasAlreadyWarm);
                res.put("loadMs", lastWarmLoadMs);
                res.put("engineLabel", warmEngineLabel);
                call.resolve(res);
            } catch (Exception e) {
                Log.w(TAG, "warmUpModel failed", e);
                call.reject("Warmup failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject result = new JSObject();
        result.put("runtimeAvailable", true);
        result.put("platform", "android");

        String activeModelId = getPrefs().getString(KEY_ACTIVE_MODEL, null);
        if (activeModelId != null && !new File(getModelsRoot(), activeModelId).exists()) {
            activeModelId = null;
            getPrefs().edit().remove(KEY_ACTIVE_MODEL).apply();
        }
        result.put("activeModelId", activeModelId);
        result.put("modelWarmed", activeModelId != null && activeModelId.equals(warmModelId) && warmTtsInstance != null);
        result.put("warmLoadMs", lastWarmLoadMs);

        JSArray installed = new JSArray();
        long modelsBytes = 0L;
        File[] dirs = getModelsRoot().listFiles();
        if (dirs != null) {
            for (File d : dirs) {
                if (!d.isDirectory()) continue;
                File onnx = findFileRecursive(d, null, ".onnx");
                File tokens = findFileRecursive(d, "tokens.txt", null);
                if (onnx == null || tokens == null) continue;

                long size = computeDirectorySize(d);
                modelsBytes += size;
                String displayName = d.getName();
                String engineType = findFileRecursive(d, "voices.bin", null) != null ? "kokoro" : "vits";
                boolean isLocalImport = false;
                String metaRaw = readTextFile(new File(d, "model-meta.json"));
                if (metaRaw != null) {
                    try {
                        JSONObject meta = new JSONObject(metaRaw);
                        displayName = meta.optString("displayName", displayName);
                        engineType = meta.optString("engineType", engineType);
                        isLocalImport = meta.optBoolean("isLocalImport", false);
                    } catch (Exception ignored) {
                    }
                }

                JSObject item = new JSObject();
                item.put("id", d.getName());
                item.put("displayName", displayName);
                item.put("engineType", engineType);
                item.put("sizeBytes", size);
                item.put("isLocalImport", isLocalImport);
                installed.put(item);
            }
        }

        long cacheBytes = computeDirectorySize(getCacheRoot());
        int cachedSegments = 0;
        File[] cachedFiles = getCacheRoot().listFiles();
        if (cachedFiles != null) cachedSegments = cachedFiles.length;

        result.put("installedModels", installed);
        result.put("modelsBytes", modelsBytes);
        result.put("cacheBytes", cacheBytes);
        result.put("cachedSegments", cachedSegments);
        result.put("totalStorageBytes", modelsBytes + cacheBytes);
        call.resolve(result);
    }

    @PluginMethod
    public void downloadModel(PluginCall call) {
        String modelId = call.getString("modelId");
        String downloadUrl = call.getString("url");
        String engineType = call.getString("engineType", "vits");
        String displayName = call.getString("displayName", modelId);

        if (modelId == null || downloadUrl == null) {
            call.reject("Missing modelId or url");
            return;
        }

        downloadExecutor.execute(() -> {
            File tmpArchive = new File(getContext().getCacheDir(), modelId + ".tar.bz2");
            File targetDir = new File(getModelsRoot(), modelId);
            try {
                emitProgress(modelId, "downloading", 0, 0, 0);

                HttpURLConnection conn = openWithRedirects(downloadUrl);
                int status = conn.getResponseCode();
                if (status < 200 || status >= 300) {
                    throw new IOException("Download failed with HTTP " + status);
                }

                long totalBytes = conn.getContentLengthLong();
                long downloaded = 0L;
                long lastEmitMs = 0L;

                try (InputStream is = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream fos = new FileOutputStream(tmpArchive)) {
                    byte[] buffer = new byte[32768];
                    int read;
                    while ((read = is.read(buffer)) != -1) {
                        fos.write(buffer, 0, read);
                        downloaded += read;
                        long now = System.currentTimeMillis();
                        if (now - lastEmitMs >= 160) {
                            lastEmitMs = now;
                            int pct = totalBytes > 0 ? (int) Math.min(82, (downloaded * 82L) / totalBytes) : 25;
                            emitProgress(modelId, "downloading", pct, downloaded, totalBytes);
                        }
                    }
                } finally {
                    conn.disconnect();
                }

                emitProgress(modelId, "extracting", 85, downloaded, totalBytes);
                deleteRecursive(targetDir);
                targetDir.mkdirs();

                extractTarBz2(tmpArchive, targetDir);
                tmpArchive.delete();

                JSONObject meta = new JSONObject();
                meta.put("id", modelId);
                meta.put("displayName", displayName);
                meta.put("engineType", engineType);
                meta.put("isLocalImport", false);
                writeTextFile(new File(targetDir, "model-meta.json"), meta.toString());

                if (getPrefs().getString(KEY_ACTIVE_MODEL, null) == null) {
                    getPrefs().edit().putString(KEY_ACTIVE_MODEL, modelId).apply();
                    ttsExecutor.execute(() -> {
                        try {
                            ensureModelLoaded(modelId);
                        } catch (Exception ignored) {
                        }
                    });
                }

                emitProgress(modelId, "ready", 100, downloaded, totalBytes);

                JSObject res = new JSObject();
                res.put("modelId", modelId);
                res.put("sizeBytes", computeDirectorySize(targetDir));
                call.resolve(res);
            } catch (Exception e) {
                Log.e(TAG, "downloadModel error", e);
                tmpArchive.delete();
                deleteRecursive(targetDir);
                emitProgress(modelId, "error", 0, 0, 0);
                call.reject("Model install failed: " + e.getMessage());
            }
        });
    }

    private HttpURLConnection openWithRedirects(String urlStr) throws IOException {
        String current = urlStr;
        for (int hops = 0; hops < 6; hops++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(60000);
            conn.setRequestProperty("User-Agent", "MachineLearningByUtsav-Android/4.3");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null) throw new IOException("Redirect without Location header");
                current = loc;
                continue;
            }
            return conn;
        }
        throw new IOException("Too many redirects");
    }

    private void extractTarBz2(File archive, File destDir) throws IOException {
        String destCanonical = destDir.getCanonicalPath();
        try (FileInputStream fis = new FileInputStream(archive);
             BufferedInputStream bis = new BufferedInputStream(fis);
             BZip2CompressorInputStream bzis = new BZip2CompressorInputStream(bis);
             TarArchiveInputStream tis = new TarArchiveInputStream(bzis)) {
            TarArchiveEntry entry;
            byte[] buf = new byte[32768];
            while ((entry = tis.getNextTarEntry()) != null) {
                File out = new File(destDir, entry.getName());
                if (!out.getCanonicalPath().startsWith(destCanonical)) {
                    continue;
                }
                if (entry.isDirectory()) {
                    out.mkdirs();
                } else {
                    File parent = out.getParentFile();
                    if (parent != null && !parent.exists()) parent.mkdirs();
                    try (FileOutputStream fos = new FileOutputStream(out)) {
                        int len;
                        while ((len = tis.read(buf)) != -1) {
                            fos.write(buf, 0, len);
                        }
                    }
                }
            }
        }
    }

    private void emitProgress(String modelId, String phase, int percent, long downloadedBytes, long totalBytes) {
        JSObject data = new JSObject();
        data.put("modelId", modelId);
        data.put("phase", phase);
        data.put("percent", percent);
        data.put("downloadedBytes", downloadedBytes);
        data.put("totalBytes", totalBytes);
        notifyListeners("downloadProgress", data);
    }

    @PluginMethod
    public void importLocalModel(PluginCall call) {
        String modelId = call.getString("modelId");
        String displayName = call.getString("displayName", "Custom Voice");
        String engineType = call.getString("engineType", "vits");
        String modelBase64 = call.getString("modelBase64");
        String tokensBase64 = call.getString("tokensBase64");
        String voicesBase64 = call.getString("voicesBase64");

        if (modelId == null || modelBase64 == null || tokensBase64 == null) {
            call.reject("Missing modelId, .onnx file, or tokens.txt");
            return;
        }

        downloadExecutor.execute(() -> {
            File targetDir = new File(getModelsRoot(), modelId);
            try {
                deleteRecursive(targetDir);
                targetDir.mkdirs();

                try (FileOutputStream fos = new FileOutputStream(new File(targetDir, "model.onnx"))) {
                    fos.write(Base64.decode(modelBase64, Base64.DEFAULT));
                }
                try (FileOutputStream fos = new FileOutputStream(new File(targetDir, "tokens.txt"))) {
                    fos.write(Base64.decode(tokensBase64, Base64.DEFAULT));
                }
                if (voicesBase64 != null && !voicesBase64.isEmpty()) {
                    try (FileOutputStream fos = new FileOutputStream(new File(targetDir, "voices.bin"))) {
                        fos.write(Base64.decode(voicesBase64, Base64.DEFAULT));
                    }
                }

                JSONObject meta = new JSONObject();
                meta.put("id", modelId);
                meta.put("displayName", displayName);
                meta.put("engineType", engineType);
                meta.put("isLocalImport", true);
                writeTextFile(new File(targetDir, "model-meta.json"), meta.toString());

                getPrefs().edit().putString(KEY_ACTIVE_MODEL, modelId).apply();
                ttsExecutor.execute(() -> {
                    try {
                        ensureModelLoaded(modelId);
                    } catch (Exception ignored) {
                    }
                });

                JSObject res = new JSObject();
                res.put("modelId", modelId);
                res.put("sizeBytes", computeDirectorySize(targetDir));
                call.resolve(res);
            } catch (Exception e) {
                deleteRecursive(targetDir);
                call.reject("Local import failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void setActiveModel(PluginCall call) {
        String modelId = call.getString("modelId");
        if (modelId == null || modelId.isEmpty()) {
            getPrefs().edit().remove(KEY_ACTIVE_MODEL).apply();
            ttsExecutor.execute(SherpaTtsPlugin::releaseWarmTts);
            call.resolve(new JSObject().put("activeModelId", JSONObject.NULL));
            return;
        }
        File dir = new File(getModelsRoot(), modelId);
        if (!dir.exists()) {
            call.reject("Voice model is not installed: " + modelId);
            return;
        }
        getPrefs().edit().putString(KEY_ACTIVE_MODEL, modelId).apply();
        ttsExecutor.execute(() -> {
            try {
                ensureModelLoaded(modelId);
            } catch (Exception e) {
                Log.w(TAG, "Background model warmup error", e);
            }
        });
        call.resolve(new JSObject().put("activeModelId", modelId));
    }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        String modelId = call.getString("modelId");
        if (modelId == null) {
            call.reject("Missing modelId");
            return;
        }
        ttsExecutor.execute(() -> {
            if (modelId.equals(warmModelId)) {
                releaseWarmTts();
            }
            if (modelId.equals(getPrefs().getString(KEY_ACTIVE_MODEL, null))) {
                getPrefs().edit().remove(KEY_ACTIVE_MODEL).apply();
            }
            deleteRecursive(new File(getModelsRoot(), modelId));
            call.resolve(new JSObject().put("deleted", true));
        });
    }

    @PluginMethod
    public void clearAudioCache(PluginCall call) {
        long freed = computeDirectorySize(getCacheRoot());
        deleteRecursive(getCacheRoot());
        getCacheRoot().mkdirs();
        JSObject res = new JSObject();
        res.put("freedBytes", freed);
        call.resolve(res);
    }

    @PluginMethod
    public void synthesizeSegment(PluginCall call) {
        String text = call.getString("text");
        String lessonId = call.getString("lessonId", "global");
        String requestedModelId = call.getString("modelId");
        float speed = call.getFloat("speed", 1.0f);
        int speakerId = call.getInt("speakerId", 0);

        if (text == null || text.trim().isEmpty()) {
            call.reject("Empty narration text");
            return;
        }

        String modelId = (requestedModelId != null && !requestedModelId.isEmpty())
                ? requestedModelId
                : getPrefs().getString(KEY_ACTIVE_MODEL, null);

        if (modelId == null || modelId.isEmpty()) {
            call.reject("No Sherpa-ONNX voice model selected");
            return;
        }

        ttsExecutor.execute(() -> {
            try {
                long startMs = System.currentTimeMillis();
                File wavFile = getCacheFile(lessonId, modelId, speakerId, speed, text);
                boolean cached = wavFile.exists() && wavFile.length() > 44;
                double audioDurationMs = 0;

                if (!cached) {
                    OfflineTts tts = ensureModelLoaded(modelId);
                    GeneratedAudio audio = tts.generate(text.trim(), speakerId, speed);
                    if (audio == null || audio.getSamples() == null || audio.getSamples().length == 0) {
                        throw new IllegalStateException("Sherpa-ONNX returned empty audio");
                    }
                    int sr = Math.max(8000, audio.getSampleRate());
                    audioDurationMs = (audio.getSamples().length * 1000.0) / sr;
                    boolean saved = audio.save(wavFile.getAbsolutePath());
                    if (!saved || !wavFile.exists()) {
                        throw new IOException("Failed to write synthesized WAV cache");
                    }
                } else if (!modelId.equals(warmModelId)) {
                    String metaRaw = readTextFile(new File(new File(getModelsRoot(), modelId), "model-meta.json"));
                    if (metaRaw != null) {
                        try {
                            JSONObject meta = new JSONObject(metaRaw);
                            warmEngineLabel = "Sherpa-ONNX: " + meta.optString("displayName", modelId);
                        } catch (Exception ignored) {
                        }
                    }
                }

                long synthesisMs = Math.max(1L, System.currentTimeMillis() - startMs);
                byte[] wavBytes = readBytes(wavFile);
                String b64 = Base64.encodeToString(wavBytes, Base64.NO_WRAP);
                double rtf = audioDurationMs > 0 ? Math.round((synthesisMs / audioDurationMs) * 100.0) / 100.0 : 0.0;

                JSObject res = new JSObject();
                res.put("audioBase64", b64);
                res.put("mimeType", "audio/wav");
                res.put("cached", cached);
                res.put("synthesisMs", synthesisMs);
                res.put("audioDurationMs", Math.round(audioDurationMs));
                res.put("realTimeFactor", rtf);
                res.put("engineLabel", warmEngineLabel);
                call.resolve(res);
            } catch (Exception e) {
                Log.e(TAG, "synthesizeSegment error", e);
                call.reject("Synthesis failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void precacheSentences(PluginCall call) {
        String requestedModelId = call.getString("modelId");
        float speed = call.getFloat("speed", 1.0f);
        int speakerId = call.getInt("speakerId", 0);
        JSArray items = call.getArray("items");

        String modelId = (requestedModelId != null && !requestedModelId.isEmpty())
                ? requestedModelId
                : getPrefs().getString(KEY_ACTIVE_MODEL, null);

        if (modelId == null || modelId.isEmpty()) {
            call.reject("No active Sherpa-ONNX voice model selected");
            return;
        }
        if (items == null || items.length() == 0) {
            call.resolve(new JSObject().put("cachedCount", 0).put("total", 0));
            return;
        }

        ttsExecutor.execute(() -> {
            try {
                OfflineTts tts = ensureModelLoaded(modelId);
                int total = items.length();
                int synthesizedNow = 0;
                int alreadyCached = 0;

                for (int i = 0; i < total; i++) {
                    JSONObject obj = items.getJSONObject(i);
                    String lessonId = obj.optString("lessonId", "global");
                    String text = obj.optString("text", "").trim();
                    if (text.isEmpty()) continue;

                    File wavFile = getCacheFile(lessonId, modelId, speakerId, speed, text);
                    if (wavFile.exists() && wavFile.length() > 44) {
                        alreadyCached++;
                    } else {
                        GeneratedAudio audio = tts.generate(text, speakerId, speed);
                        if (audio != null && audio.getSamples() != null && audio.getSamples().length > 0) {
                            audio.save(wavFile.getAbsolutePath());
                            synthesizedNow++;
                        }
                    }

                    JSObject prog = new JSObject();
                    prog.put("completed", i + 1);
                    prog.put("total", total);
                    prog.put("percent", Math.round(((i + 1) * 100f) / total));
                    notifyListeners("precacheProgress", prog);
                }

                JSObject res = new JSObject();
                res.put("total", total);
                res.put("synthesizedNow", synthesizedNow);
                res.put("alreadyCached", alreadyCached);
                res.put("cacheBytes", computeDirectorySize(getCacheRoot()));
                call.resolve(res);
            } catch (Exception e) {
                Log.e(TAG, "precacheSentences error", e);
                call.reject("Pre-cache failed: " + e.getMessage());
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        // Keep static warmTtsInstance alive for fast resume; only stop local executors
        downloadExecutor.shutdownNow();
        ttsExecutor.shutdownNow();
        super.handleOnDestroy();
    }
}
