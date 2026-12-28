const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const https = require('node:https');
const http = require('node:http');
const { execFile } = require('node:child_process');
const { app } = require('electron');

function getRootDir() {
  return path.join(app.getPath('userData'), 'sherpa-onnx');
}

function getModelsDir() {
  const dir = path.join(getRootDir(), 'models');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getCacheDir() {
  const dir = path.join(getRootDir(), 'audio-cache');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getPrefsPath() {
  return path.join(getRootDir(), 'prefs.json');
}

function readPrefs() {
  try {
    return JSON.parse(fs.readFileSync(getPrefsPath(), 'utf8'));
  } catch {
    return { activeModelId: null };
  }
}

function writePrefs(prefs) {
  fs.mkdirSync(getRootDir(), { recursive: true });
  fs.writeFileSync(getPrefsPath(), JSON.stringify(prefs, null, 2), 'utf8');
}

function dirSize(target) {
  if (!fs.existsSync(target)) return 0;
  const stat = fs.statSync(target);
  if (stat.isFile()) return stat.size;
  let total = 0;
  for (const name of fs.readdirSync(target)) {
    total += dirSize(path.join(target, name));
  }
  return total;
}

function sanitizeKeyPart(raw) {
  if (!raw) return 'global';
  return String(raw).replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getCacheWavPath(lessonId, modelId, speakerId, speed, text) {
  const hash = crypto
    .createHash('sha256')
    .update(`${speakerId}|${Number(speed).toFixed(2)}|${text.trim()}`)
    .digest('hex')
    .slice(0, 24);
  return path.join(
    getCacheDir(),
    `${sanitizeKeyPart(lessonId)}__${sanitizeKeyPart(modelId)}__${hash}.wav`,
  );
}

function findFileRecursive(dir, exactName, suffix) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile()) {
      if (exactName && entry.name === exactName) return path.join(dir, entry.name);
      if (suffix && entry.name.endsWith(suffix)) return path.join(dir, entry.name);
    }
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const hit = findFileRecursive(path.join(dir, entry.name), exactName, suffix);
      if (hit) return hit;
    }
  }
  return null;
}

function findDirRecursive(dir, exactName) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const full = path.join(dir, entry.name);
      if (entry.name === exactName) return full;
      const hit = findDirRecursive(full, exactName);
      if (hit) return hit;
    }
  }
  return null;
}

function downloadFile(urlStr, destPath, onProgress, hops = 0) {
  return new Promise((resolve, reject) => {
    if (hops > 6) return reject(new Error('Too many redirects'));
    const client = urlStr.startsWith('https:') ? https : http;
    const req = client.get(
      urlStr,
      { headers: { 'User-Agent': 'MachineLearningByUtsav-Desktop/4.3' } },
      (res) => {
        if (
          res.statusCode &&
          [301, 302, 303, 307, 308].includes(res.statusCode) &&
          res.headers.location
        ) {
          res.resume();
          downloadFile(res.headers.location, destPath, onProgress, hops + 1).then(resolve, reject);
          return;
        }
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        const total = Number(res.headers['content-length'] || 0);
        let downloaded = 0;
        let lastEmit = 0;
        const out = fs.createWriteStream(destPath);
        res.on('data', (chunk) => {
          downloaded += chunk.length;
          const now = Date.now();
          if (now - lastEmit >= 160) {
            lastEmit = now;
            const pct = total > 0 ? Math.min(82, Math.round((downloaded / total) * 82)) : 25;
            onProgress?.({ phase: 'downloading', percent: pct, downloadedBytes: downloaded, totalBytes: total });
          }
        });
        res.pipe(out);
        out.on('finish', () => {
          out.close(() => resolve({ downloaded, total }));
        });
        out.on('error', reject);
      },
    );
    req.on('error', reject);
  });
}

function extractTarBz2(archivePath, destDir) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(destDir, { recursive: true });
    execFile('tar', ['-xjf', archivePath, '-C', destDir], (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

function getStatus() {
  const modelsDir = getModelsDir();
  const cacheDir = getCacheDir();
  const prefs = readPrefs();
  let activeModelId = prefs.activeModelId || null;

  if (activeModelId && !fs.existsSync(path.join(modelsDir, activeModelId))) {
    activeModelId = null;
    writePrefs({ activeModelId: null });
  }

  const installedModels = [];
  let modelsBytes = 0;
  for (const entry of fs.readdirSync(modelsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const full = path.join(modelsDir, entry.name);
    const onnx = findFileRecursive(full, null, '.onnx');
    const tokens = findFileRecursive(full, 'tokens.txt', null);
    if (!onnx || !tokens) continue;

    const sizeBytes = dirSize(full);
    modelsBytes += sizeBytes;
    let displayName = entry.name;
    let engineType = findFileRecursive(full, 'voices.bin', null) ? 'kokoro' : 'vits';
    let isLocalImport = false;
    const metaPath = path.join(full, 'model-meta.json');
    if (fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        displayName = meta.displayName || displayName;
        engineType = meta.engineType || engineType;
        isLocalImport = Boolean(meta.isLocalImport);
      } catch {
        // Ignore malformed meta
      }
    }
    installedModels.push({
      id: entry.name,
      displayName,
      engineType,
      sizeBytes,
      isLocalImport,
    });
  }

  const cacheBytes = dirSize(cacheDir);
  const cachedSegments = fs.existsSync(cacheDir) ? fs.readdirSync(cacheDir).length : 0;

  return {
    runtimeAvailable: true,
    platform: 'desktop',
    activeModelId,
    modelWarmed: Boolean(activeModelId),
    warmLoadMs: 0,
    installedModels,
    modelsBytes,
    cacheBytes,
    cachedSegments,
    totalStorageBytes: modelsBytes + cacheBytes,
  };
}

function warmUpModel(modelId) {
  const prefs = readPrefs();
  const target = modelId || prefs.activeModelId;
  return {
    warmed: Boolean(target && fs.existsSync(path.join(getModelsDir(), target))),
    modelId: target || null,
    alreadyWarm: true,
    loadMs: 0,
  };
}

async function downloadModel(params, emitProgress) {
  const { modelId, url, engineType = 'vits', displayName = modelId } = params;
  const tmpArchive = path.join(app.getPath('temp'), `${modelId}-${Date.now()}.tar.bz2`);
  const targetDir = path.join(getModelsDir(), modelId);

  try {
    emitProgress({ modelId, phase: 'downloading', percent: 0, downloadedBytes: 0, totalBytes: 0 });
    const { downloaded, total } = await downloadFile(url, tmpArchive, (p) =>
      emitProgress({ modelId, ...p }),
    );
    emitProgress({ modelId, phase: 'extracting', percent: 86, downloadedBytes: downloaded, totalBytes: total });
    fs.rmSync(targetDir, { recursive: true, force: true });
    await extractTarBz2(tmpArchive, targetDir);
    fs.rmSync(tmpArchive, { force: true });

    fs.writeFileSync(
      path.join(targetDir, 'model-meta.json'),
      JSON.stringify({ id: modelId, displayName, engineType, isLocalImport: false }, null, 2),
      'utf8',
    );

    const prefs = readPrefs();
    if (!prefs.activeModelId) {
      writePrefs({ activeModelId: modelId });
    }
    emitProgress({ modelId, phase: 'ready', percent: 100, downloadedBytes: downloaded, totalBytes: total });
    return { modelId, sizeBytes: dirSize(targetDir) };
  } catch (err) {
    fs.rmSync(tmpArchive, { force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
    emitProgress({ modelId, phase: 'error', percent: 0, downloadedBytes: 0, totalBytes: 0 });
    throw err;
  }
}

function importLocalModel(params) {
  const { modelId, displayName, engineType = 'vits', modelBase64, tokensBase64, voicesBase64 } = params;
  const targetDir = path.join(getModelsDir(), modelId);
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'model.onnx'), Buffer.from(modelBase64, 'base64'));
  fs.writeFileSync(path.join(targetDir, 'tokens.txt'), Buffer.from(tokensBase64, 'base64'));
  if (voicesBase64) {
    fs.writeFileSync(path.join(targetDir, 'voices.bin'), Buffer.from(voicesBase64, 'base64'));
  }
  fs.writeFileSync(
    path.join(targetDir, 'model-meta.json'),
    JSON.stringify({ id: modelId, displayName, engineType, isLocalImport: true }, null, 2),
    'utf8',
  );
  writePrefs({ activeModelId: modelId });
  return { modelId, sizeBytes: dirSize(targetDir) };
}

function setActiveModel(modelId) {
  if (!modelId) {
    writePrefs({ activeModelId: null });
    return { activeModelId: null };
  }
  const targetDir = path.join(getModelsDir(), modelId);
  if (!fs.existsSync(targetDir)) {
    throw new Error(`Voice model not installed: ${modelId}`);
  }
  writePrefs({ activeModelId: modelId });
  return { activeModelId: modelId };
}

function deleteModel(modelId) {
  const prefs = readPrefs();
  if (prefs.activeModelId === modelId) {
    writePrefs({ activeModelId: null });
  }
  fs.rmSync(path.join(getModelsDir(), modelId), { recursive: true, force: true });
  return { deleted: true };
}

function clearAudioCache() {
  const cacheDir = getCacheDir();
  const freedBytes = dirSize(cacheDir);
  fs.rmSync(cacheDir, { recursive: true, force: true });
  fs.mkdirSync(cacheDir, { recursive: true });
  return { freedBytes };
}

function runDesktopCliSynthesis({ modelDir, engineType, text, speed, speakerId, outputWav }) {
  return new Promise((resolve, reject) => {
    const onnx =
      findFileRecursive(modelDir, 'model.int8.onnx', null) ||
      findFileRecursive(modelDir, 'model.onnx', null) ||
      findFileRecursive(modelDir, null, '.onnx');
    const tokens = findFileRecursive(modelDir, 'tokens.txt', null);
    const voices = findFileRecursive(modelDir, 'voices.bin', null);
    const dataDir = findDirRecursive(modelDir, 'espeak-ng-data');
    const lexicon =
      findFileRecursive(modelDir, 'lexicon.txt', null) ||
      findFileRecursive(modelDir, 'lexicon-us-en.txt', null);

    if (!onnx || !tokens) {
      return reject(new Error('Model files missing .onnx or tokens.txt'));
    }

    const args = [];
    if (engineType === 'kokoro' || voices) {
      args.push(`--kokoro-model=${onnx}`, `--kokoro-tokens=${tokens}`);
      if (voices) args.push(`--kokoro-voices=${voices}`);
      if (dataDir) args.push(`--kokoro-data-dir=${dataDir}`);
      if (lexicon) args.push(`--kokoro-lexicon=${lexicon}`);
      args.push('--kokoro-lang=en');
    } else {
      args.push(`--vits-model=${onnx}`, `--vits-tokens=${tokens}`);
      if (dataDir) args.push(`--vits-data-dir=${dataDir}`);
      if (lexicon) args.push(`--vits-lexicon=${lexicon}`);
    }
    args.push(`--sid=${speakerId}`, `--output-filename=${outputWav}`, text);

    execFile('sherpa-onnx-offline-tts', args, { timeout: 45000 }, (err) => {
      if (!err && fs.existsSync(outputWav) && fs.statSync(outputWav).size > 44) {
        return resolve();
      }
      const pyScript = [
        'import sys, sherpa_onnx, soundfile as sf',
        'model, tokens, voices, data_dir, engine, out_wav, text, sid, speed = sys.argv[1:10]',
        'if engine == "kokoro" or voices:',
        '  cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=model, voices=voices, tokens=tokens, data_dir=data_dir, lang="en"), num_threads=4))',
        'else:',
        '  cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=model, tokens=tokens, data_dir=data_dir), num_threads=4))',
        'tts = sherpa_onnx.OfflineTts(cfg)',
        'audio = tts.generate(text, sid=int(sid), speed=float(speed))',
        'sf.write(out_wav, audio.samples, audio.sample_rate)',
      ].join('\n');

      execFile(
        'python',
        [
          '-c',
          pyScript,
          onnx,
          tokens,
          voices || '',
          dataDir || '',
          engineType,
          outputWav,
          text,
          String(speakerId),
          String(speed),
        ],
        { timeout: 45000 },
        (pyErr) => {
          if (!pyErr && fs.existsSync(outputWav) && fs.statSync(outputWav).size > 44) {
            return resolve();
          }
          reject(new Error('Local desktop sherpa-onnx runtime binary not installed on PATH'));
        },
      );
    });
  });
}

async function synthesizeSegment({ text, lessonId = 'global', modelId, speed = 1.0, speakerId = 0 }) {
  const startMs = Date.now();
  const prefs = readPrefs();
  const targetModelId = modelId || prefs.activeModelId;
  if (!targetModelId) throw new Error('No Sherpa-ONNX model active');

  const modelDir = path.join(getModelsDir(), targetModelId);
  if (!fs.existsSync(modelDir)) throw new Error('Model directory not found');

  let displayName = targetModelId;
  let engineType = 'vits';
  const metaPath = path.join(modelDir, 'model-meta.json');
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      displayName = meta.displayName || displayName;
      engineType = meta.engineType || engineType;
    } catch {
      // ignore
    }
  }

  const wavPath = getCacheWavPath(lessonId, targetModelId, speakerId, speed, text);
  const cached = fs.existsSync(wavPath) && fs.statSync(wavPath).size > 44;

  if (!cached) {
    await runDesktopCliSynthesis({
      modelDir,
      engineType,
      text: text.trim(),
      speed,
      speakerId,
      outputWav: wavPath,
    });
  }

  const synthesisMs = Math.max(1, Date.now() - startMs);
  const audioBase64 = fs.readFileSync(wavPath).toString('base64');
  return {
    audioBase64,
    mimeType: 'audio/wav',
    cached,
    synthesisMs,
    realTimeFactor: 0,
    engineLabel: `Sherpa-ONNX: ${displayName}`,
  };
}

async function precacheSentences({ items = [], modelId, speed = 1.0, speakerId = 0 }, emitProgress) {
  const total = items.length;
  let synthesizedNow = 0;
  let alreadyCached = 0;
  for (let i = 0; i < total; i++) {
    const { lessonId = 'global', text = '' } = items[i];
    if (!text.trim()) continue;
    const res = await synthesizeSegment({ text, lessonId, modelId, speed, speakerId });
    if (res.cached) alreadyCached++;
    else synthesizedNow++;
    emitProgress?.({
      completed: i + 1,
      total,
      percent: Math.round(((i + 1) / total) * 100),
    });
  }
  return {
    total,
    synthesizedNow,
    alreadyCached,
    cacheBytes: dirSize(getCacheDir()),
  };
}

module.exports = {
  getStatus,
  warmUpModel,
  downloadModel,
  importLocalModel,
  setActiveModel,
  deleteModel,
  clearAudioCache,
  synthesizeSegment,
  precacheSentences,
};
