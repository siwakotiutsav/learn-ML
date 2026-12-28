package np.com.siwakotiutsav.mlbyutsav;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.util.Log;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "LanSync")
public class LanSyncPlugin extends Plugin {
    private static final String TAG = "LanSyncPlugin";
    private static final String SERVICE_TYPE = "_mlutsav._tcp.";
    private static final String PREFS = "ml_by_utsav_lan_sync_prefs";
    private static final String KEY_PEERS = "trusted_peers_json";
    private static final String KEY_SAF_URI = "cloud_saf_uri";

    private final ExecutorService ioExecutor = Executors.newCachedThreadPool();
    private final Map<String, JSONObject> discoveredPeers = new ConcurrentHashMap<>();

    private ServerSocket serverSocket = null;
    private volatile boolean running = false;
    private volatile boolean autoSync = true;
    private int serverPort = 0;

    private String localDeviceId = "android-ml";
    private String localDeviceName = Build.MODEL != null ? Build.MODEL : "Android Device";
    private String localPayloadJson = "{}";
    private String pairingPin = generatePin();
    private String lastSyncedPeerName = null;
    private String lastSyncedAt = null;

    private NsdManager nsdManager = null;
    private NsdManager.RegistrationListener registrationListener = null;
    private NsdManager.DiscoveryListener discoveryListener = null;

    private static String generatePin() {
        int pin = 1000 + new SecureRandom().nextInt(9000);
        return String.valueOf(pin);
    }

    private static String generateToken() {
        byte[] bytes = new byte[24];
        new SecureRandom().nextBytes(bytes);
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    private SharedPreferences getPrefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private JSONObject loadTrustedPeers() {
        try {
            return new JSONObject(getPrefs().getString(KEY_PEERS, "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private void saveTrustedPeers(JSONObject peers) {
        getPrefs().edit().putString(KEY_PEERS, peers.toString()).apply();
    }

    private String getLocalIpAddress() {
        try {
            for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                for (InetAddress addr : Collections.list(nif.getInetAddresses())) {
                    if (!addr.isLoopbackAddress() && addr instanceof Inet4Address) {
                        return addr.getHostAddress();
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return "127.0.0.1";
    }

    private JSObject buildStatusObject() {
        JSONObject trusted = loadTrustedPeers();
        JSObject obj = new JSObject();
        obj.put("supported", true);
        obj.put("platform", "android");
        obj.put("enabled", running);
        obj.put("deviceId", localDeviceId);
        obj.put("deviceName", localDeviceName);
        obj.put("port", serverPort);
        obj.put("localIp", getLocalIpAddress());
        obj.put("pairingPin", pairingPin);
        if (lastSyncedPeerName != null) obj.put("lastSyncedPeerName", lastSyncedPeerName);
        if (lastSyncedAt != null) obj.put("lastSyncedAt", lastSyncedAt);

        JSArray discArr = new JSArray();
        for (JSONObject p : discoveredPeers.values()) {
            JSObject item = new JSObject();
            String id = p.optString("deviceId");
            item.put("deviceId", id);
            item.put("deviceName", p.optString("deviceName", id));
            item.put("host", p.optString("host"));
            item.put("port", p.optInt("port"));
            item.put("platform", p.optString("platform", "desktop"));
            item.put("paired", trusted.has(id));
            item.put("lastSeenAt", p.optString("lastSeenAt"));
            discArr.put(item);
        }
        obj.put("discoveredPeers", discArr);

        JSArray trustArr = new JSArray();
        Iterator<String> keys = trusted.keys();
        while (keys.hasNext()) {
            String k = keys.next();
            JSONObject tp = trusted.optJSONObject(k);
            if (tp == null) continue;
            JSObject item = new JSObject();
            item.put("deviceId", tp.optString("deviceId", k));
            item.put("deviceName", tp.optString("deviceName", k));
            item.put("platform", tp.optString("platform", "desktop"));
            if (tp.has("lastSyncedAt")) item.put("lastSyncedAt", tp.optString("lastSyncedAt"));
            trustArr.put(item);
        }
        obj.put("trustedPeers", trustArr);
        return obj;
    }

    private void emitStatusEvent(String type, String peerName, String remoteJson) {
        JSObject evt = new JSObject();
        evt.put("type", type);
        if (peerName != null) evt.put("peerName", peerName);
        if (remoteJson != null) evt.put("remoteJson", remoteJson);
        evt.put("status", buildStatusObject());
        notifyListeners("syncEvent", evt);
    }

    @PluginMethod
    public void startService(PluginCall call) {
        localDeviceId = call.getString("deviceId", localDeviceId);
        localDeviceName = call.getString("deviceName", localDeviceName);
        autoSync = Boolean.TRUE.equals(call.getBoolean("autoSync", true));
        String pj = call.getString("payloadJson");
        if (pj != null) localPayloadJson = pj;

        if (running && serverSocket != null) {
            call.resolve(buildStatusObject());
            return;
        }

        ioExecutor.execute(() -> {
            try {
                serverSocket = new ServerSocket(0);
                serverPort = serverSocket.getLocalPort();
                running = true;
                startHttpAcceptLoop();
                startNsd();
                call.resolve(buildStatusObject());
            } catch (Exception e) {
                Log.e(TAG, "startService error", e);
                call.reject("LAN sync startup failed: " + e.getMessage());
            }
        });
    }

    private void startHttpAcceptLoop() {
        ioExecutor.execute(() -> {
            while (running && serverSocket != null && !serverSocket.isClosed()) {
                try {
                    Socket client = serverSocket.accept();
                    ioExecutor.execute(() -> handleClient(client));
                } catch (Exception ignored) {
                }
            }
        });
    }

    private void handleClient(Socket socket) {
        try (Socket s = socket;
             InputStream is = s.getInputStream();
             OutputStream os = s.getOutputStream()) {
            s.setSoTimeout(8000);
            BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
            String requestLine = reader.readLine();
            if (requestLine == null) return;
            String[] parts = requestLine.split(" ");
            String method = parts.length > 0 ? parts[0] : "GET";
            String route = parts.length > 1 ? parts[1] : "/";

            int contentLength = 0;
            String authHeader = "";
            String line;
            while ((line = reader.readLine()) != null && !line.isEmpty()) {
                String lower = line.toLowerCase();
                if (lower.startsWith("content-length:")) {
                    contentLength = Integer.parseInt(line.substring(15).trim());
                } else if (lower.startsWith("authorization:")) {
                    authHeader = line.substring(14).trim();
                }
            }

            String bodyStr = "";
            if (contentLength > 0 && contentLength < 2_000_000) {
                char[] buf = new char[contentLength];
                int read = 0;
                while (read < contentLength) {
                    int n = reader.read(buf, read, contentLength - read);
                    if (n < 0) break;
                    read += n;
                }
                bodyStr = new String(buf, 0, read);
            }

            if ("/ping".equals(route)) {
                JSONObject ok = new JSONObject();
                ok.put("ok", true);
                ok.put("deviceId", localDeviceId);
                ok.put("deviceName", localDeviceName);
                writeHttpResponse(os, 200, ok.toString());
                return;
            }

            JSONObject body = bodyStr.isEmpty() ? new JSONObject() : new JSONObject(bodyStr);

            if ("/pair".equals(route) && "POST".equalsIgnoreCase(method)) {
                if (!pairingPin.equals(body.optString("pin", "").trim())) {
                    writeHttpResponse(os, 403, "{\"error\":\"Invalid 4-digit PIN\"}");
                    return;
                }
                String token = generateToken();
                String peerId = body.optString("deviceId", "peer-" + System.currentTimeMillis());
                String peerName = body.optString("deviceName", "Paired Device");
                String nowIso = java.time.Instant.now().toString();

                JSONObject trusted = loadTrustedPeers();
                JSONObject rec = new JSONObject();
                rec.put("deviceId", peerId);
                rec.put("deviceName", peerName);
                rec.put("platform", body.optString("platform", "desktop"));
                rec.put("token", token);
                rec.put("lastSyncedAt", nowIso);
                trusted.put(peerId, rec);
                saveTrustedPeers(trusted);

                lastSyncedPeerName = peerName;
                lastSyncedAt = nowIso;
                pairingPin = generatePin();

                JSONObject resp = new JSONObject();
                resp.put("paired", true);
                resp.put("token", token);
                resp.put("deviceId", localDeviceId);
                resp.put("deviceName", localDeviceName);
                resp.put("payloadJson", localPayloadJson);
                writeHttpResponse(os, 200, resp.toString());
                emitStatusEvent("status-updated", peerName, null);
                return;
            }

            if ("/sync".equals(route) && "POST".equalsIgnoreCase(method)) {
                String token = authHeader.replaceFirst("(?i)^Bearer\\s+", "").trim();
                String peerId = body.optString("deviceId", "");
                JSONObject trusted = loadTrustedPeers();
                JSONObject rec = trusted.optJSONObject(peerId);
                if (rec == null || !token.equals(rec.optString("token", ""))) {
                    writeHttpResponse(os, 401, "{\"error\":\"Untrusted device\"}");
                    return;
                }
                String nowIso = java.time.Instant.now().toString();
                String peerName = rec.optString("deviceName", peerId);
                rec.put("lastSyncedAt", nowIso);
                saveTrustedPeers(trusted);
                lastSyncedPeerName = peerName;
                lastSyncedAt = nowIso;

                String remoteJson = body.optString("payloadJson", null);
                if (remoteJson != null && !remoteJson.isEmpty()) {
                    emitStatusEvent("progress-received", peerName, remoteJson);
                }

                JSONObject resp = new JSONObject();
                resp.put("synced", true);
                resp.put("deviceId", localDeviceId);
                resp.put("deviceName", localDeviceName);
                resp.put("payloadJson", localPayloadJson);
                writeHttpResponse(os, 200, resp.toString());
                return;
            }

            writeHttpResponse(os, 404, "{\"error\":\"Not found\"}");
        } catch (Exception e) {
            Log.w(TAG, "HTTP handler error", e);
        }
    }

    private void writeHttpResponse(OutputStream os, int status, String json) throws Exception {
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        String header = "HTTP/1.1 " + status + " OK\r\n"
                + "Content-Type: application/json\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Connection: close\r\n\r\n";
        os.write(header.getBytes(StandardCharsets.UTF_8));
        os.write(body);
        os.flush();
    }

    private void startNsd() {
        try {
            nsdManager = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
            if (nsdManager == null) return;

            NsdServiceInfo serviceInfo = new NsdServiceInfo();
            serviceInfo.setServiceName(localDeviceId);
            serviceInfo.setServiceType(SERVICE_TYPE);
            serviceInfo.setPort(serverPort);
            serviceInfo.setAttribute("id", localDeviceId);
            serviceInfo.setAttribute("name", localDeviceName);
            serviceInfo.setAttribute("port", String.valueOf(serverPort));
            serviceInfo.setAttribute("platform", "android");

            registrationListener = new NsdManager.RegistrationListener() {
                @Override public void onServiceRegistered(NsdServiceInfo info) {}
                @Override public void onRegistrationFailed(NsdServiceInfo info, int err) {}
                @Override public void onServiceUnregistered(NsdServiceInfo info) {}
                @Override public void onUnregistrationFailed(NsdServiceInfo info, int err) {}
            };
            nsdManager.registerService(serviceInfo, NsdManager.PROTOCOL_DNS_SD, registrationListener);

            discoveryListener = new NsdManager.DiscoveryListener() {
                @Override public void onDiscoveryStarted(String regType) {}
                @Override public void onDiscoveryStopped(String serviceType) {}
                @Override public void onStartDiscoveryFailed(String serviceType, int errorCode) {}
                @Override public void onStopDiscoveryFailed(String serviceType, int errorCode) {}
                @Override public void onServiceLost(NsdServiceInfo service) {
                    discoveredPeers.remove(service.getServiceName());
                    emitStatusEvent("status-updated", null, null);
                }
                @Override public void onServiceFound(NsdServiceInfo service) {
                    if (localDeviceId.equals(service.getServiceName())) return;
                    nsdManager.resolveService(service, new NsdManager.ResolveListener() {
                        @Override public void onResolveFailed(NsdServiceInfo info, int err) {}
                        @Override public void onServiceResolved(NsdServiceInfo resolved) {
                            try {
                                InetAddress host = resolved.getHost();
                                if (host == null) return;
                                String id = resolved.getServiceName();
                                if (id.equals(localDeviceId)) return;
                                JSONObject peer = new JSONObject();
                                peer.put("deviceId", id);
                                peer.put("deviceName", id);
                                peer.put("host", host.getHostAddress());
                                peer.put("port", resolved.getPort());
                                peer.put("platform", "desktop");
                                peer.put("lastSeenAt", java.time.Instant.now().toString());
                                discoveredPeers.put(id, peer);
                                emitStatusEvent("peer-discovered", id, null);
                            } catch (Exception ignored) {
                            }
                        }
                    });
                }
            };
            nsdManager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, discoveryListener);
        } catch (Exception e) {
            Log.w(TAG, "NSD startup failed", e);
        }
    }

    @PluginMethod
    public void stopService(PluginCall call) {
        cleanupService();
        call.resolve();
    }

    private void cleanupService() {
        running = false;
        try {
            if (nsdManager != null && registrationListener != null) {
                nsdManager.unregisterService(registrationListener);
            }
            if (nsdManager != null && discoveryListener != null) {
                nsdManager.stopServiceDiscovery(discoveryListener);
            }
        } catch (Exception ignored) {
        }
        try {
            if (serverSocket != null) serverSocket.close();
        } catch (Exception ignored) {
        }
        serverSocket = null;
        serverPort = 0;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(buildStatusObject());
    }

    @PluginMethod
    public void updateLocalProgress(PluginCall call) {
        String pj = call.getString("payloadJson");
        if (pj != null) localPayloadJson = pj;
        call.resolve();
    }

    private JSONObject postRemoteJson(String host, int port, String route, JSONObject body, String token) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL("http://" + host + ":" + port + route).openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(6000);
        conn.setReadTimeout(8000);
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/json");
        if (token != null) conn.setRequestProperty("Authorization", "Bearer " + token);

        byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
        try (OutputStream os = conn.getOutputStream()) {
            os.write(bytes);
        }
        int code = conn.getResponseCode();
        InputStream stream = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        if (stream != null) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = stream.read(buf)) > 0) baos.write(buf, 0, n);
            stream.close();
        }
        conn.disconnect();
        String txt = baos.toString("UTF-8");
        if (code < 200 || code >= 300) {
            throw new Exception(txt.isEmpty() ? ("HTTP " + code) : txt);
        }
        return txt.isEmpty() ? new JSONObject() : new JSONObject(txt);
    }

    @PluginMethod
    public void pairWithPeer(PluginCall call) {
        String host = call.getString("host");
        Integer port = call.getInt("port");
        String pin = call.getString("pin");
        if (host == null || port == null || pin == null) {
            call.reject("Missing host, port, or PIN");
            return;
        }
        ioExecutor.execute(() -> {
            try {
                JSONObject req = new JSONObject();
                req.put("pin", pin.trim());
                req.put("deviceId", localDeviceId);
                req.put("deviceName", localDeviceName);
                req.put("platform", "android");

                JSONObject resp = postRemoteJson(host, port, "/pair", req, null);
                String token = resp.optString("token", "");
                if (!resp.optBoolean("paired", false) || token.isEmpty()) {
                    throw new Exception("Pairing rejected");
                }
                String remoteId = resp.optString("deviceId", call.getString("deviceId", host));
                String remoteName = resp.optString("deviceName", call.getString("deviceName", host));
                String nowIso = java.time.Instant.now().toString();

                JSONObject trusted = loadTrustedPeers();
                JSONObject rec = new JSONObject();
                rec.put("deviceId", remoteId);
                rec.put("deviceName", remoteName);
                rec.put("platform", "desktop");
                rec.put("token", token);
                rec.put("lastSyncedAt", nowIso);
                trusted.put(remoteId, rec);
                saveTrustedPeers(trusted);
                lastSyncedPeerName = remoteName;
                lastSyncedAt = nowIso;

                JSObject out = new JSObject();
                out.put("paired", true);
                out.put("peerName", remoteName);
                if (resp.has("payloadJson")) out.put("remoteJson", resp.optString("payloadJson"));
                call.resolve(out);
                emitStatusEvent("status-updated", remoteName, null);
            } catch (Exception e) {
                call.reject("Pairing failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void syncWithPeer(PluginCall call) {
        String host = call.getString("host");
        Integer port = call.getInt("port");
        String deviceId = call.getString("deviceId");
        String pj = call.getString("payloadJson");
        if (pj != null) localPayloadJson = pj;
        if (host == null || port == null || deviceId == null) {
            call.reject("Missing sync target");
            return;
        }
        ioExecutor.execute(() -> {
            try {
                JSONObject trusted = loadTrustedPeers();
                JSONObject rec = trusted.optJSONObject(deviceId);
                if (rec == null || rec.optString("token", "").isEmpty()) {
                    throw new Exception("Device is not paired yet.");
                }
                JSONObject req = new JSONObject();
                req.put("deviceId", localDeviceId);
                req.put("deviceName", localDeviceName);
                req.put("payloadJson", localPayloadJson);

                JSONObject resp = postRemoteJson(host, port, "/sync", req, rec.getString("token"));
                String nowIso = java.time.Instant.now().toString();
                String peerName = rec.optString("deviceName", deviceId);
                rec.put("lastSyncedAt", nowIso);
                saveTrustedPeers(trusted);
                lastSyncedPeerName = peerName;
                lastSyncedAt = nowIso;

                JSObject out = new JSObject();
                out.put("synced", true);
                out.put("peerName", peerName);
                if (resp.has("payloadJson")) out.put("remoteJson", resp.optString("payloadJson"));
                call.resolve(out);
                emitStatusEvent("status-updated", peerName, null);
            } catch (Exception e) {
                call.reject("Sync failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void unpairPeer(PluginCall call) {
        String deviceId = call.getString("deviceId");
        if (deviceId != null) {
            JSONObject trusted = loadTrustedPeers();
            trusted.remove(deviceId);
            saveTrustedPeers(trusted);
        }
        call.resolve();
        emitStatusEvent("status-updated", null, null);
    }

    // ── Android Storage Access Framework (SAF) Cloud File Sync (Google Drive / OneDrive) ──

    @PluginMethod
    public void linkCloudDocument(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, "ml-progress.json");
        startActivityForResult(call, intent, "handleCloudDocPicked");
    }

    @ActivityCallback
    private void handleCloudDocPicked(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Cloud sync file selection cancelled.");
            return;
        }
        Uri uri = result.getData().getData();
        try {
            int flags = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
            getContext().getContentResolver().takePersistableUriPermission(uri, flags);
        } catch (Exception ignored) {
        }
        getPrefs().edit().putString(KEY_SAF_URI, uri.toString()).apply();

        String existing = readUriText(uri);
        JSObject res = new JSObject();
        res.put("displayName", uri.getLastPathSegment() != null ? uri.getLastPathSegment() : "ml-progress.json");
        if (existing != null) res.put("remoteJson", existing);
        call.resolve(res);
    }

    @PluginMethod
    public void readCloudDocument(PluginCall call) {
        String uriStr = getPrefs().getString(KEY_SAF_URI, null);
        if (uriStr == null) {
            call.resolve(new JSObject().put("linked", false));
            return;
        }
        String text = readUriText(Uri.parse(uriStr));
        JSObject res = new JSObject();
        res.put("linked", true);
        if (text != null) res.put("remoteJson", text);
        call.resolve(res);
    }

    @PluginMethod
    public void writeCloudDocument(PluginCall call) {
        String uriStr = getPrefs().getString(KEY_SAF_URI, null);
        String payload = call.getString("payloadJson");
        if (uriStr == null || payload == null) {
            call.resolve();
            return;
        }
        try (OutputStream os = getContext().getContentResolver().openOutputStream(Uri.parse(uriStr), "wt")) {
            if (os != null) {
                os.write(payload.getBytes(StandardCharsets.UTF_8));
                os.flush();
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Cloud write failed: " + e.getMessage());
        }
    }

    private String readUriText(Uri uri) {
        try (InputStream is = getContext().getContentResolver().openInputStream(uri);
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            if (is == null) return null;
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) > 0) baos.write(buf, 0, n);
            return baos.toString("UTF-8");
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        cleanupService();
        ioExecutor.shutdownNow();
        super.handleOnDestroy();
    }
}
