import { Capacitor, registerPlugin } from '@capacitor/core';

export type VoiceEngineType = 'kokoro' | 'vits';
export type VoiceTier = 'fast' | 'high-quality';

export interface VoiceCatalogEntry {
  id: string;
  name: string;
  shortLabel: string;
  tier: VoiceTier;
  tierLabel: string;
  speedBenchmark: string;
  engineType: VoiceEngineType;
  description: string;
  recommended?: boolean;
  lightweight?: boolean;
  sizeLabel: string;
  sizeBytes: number;
  url: string;
  speakerId: number;
  sampleText: string;
}

export interface InstalledVoiceModel {
  id: string;
  displayName: string;
  engineType: VoiceEngineType;
  sizeBytes: number;
  isLocalImport?: boolean;
}

export interface VoiceRuntimeStatus {
  runtimeAvailable: boolean;
  platform: 'android' | 'desktop' | 'web';
  activeModelId: string | null;
  modelWarmed?: boolean;
  warmLoadMs?: number;
  installedModels: InstalledVoiceModel[];
  modelsBytes: number;
  cacheBytes: number;
  cachedSegments?: number;
  totalStorageBytes: number;
}

export interface VoiceDownloadProgress {
  modelId: string;
  phase: 'downloading' | 'extracting' | 'ready' | 'error';
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface VoicePrecacheProgress {
  completed: number;
  total: number;
  percent: number;
}

export interface VoiceBenchmarkSnapshot {
  modelId: string;
  engineLabel: string;
  synthesisMs: number;
  realTimeFactor: number;
  cached: boolean;
  measuredAt: string;
}

export interface SynthesizedSegmentResult {
  audioUrl: string;
  cached: boolean;
  synthesisMs: number;
  realTimeFactor: number;
  engineLabel: string;
  revokeAfterUse?: boolean;
}

export const VOICE_CATALOG: VoiceCatalogEntry[] = [
  {
    id: 'piper-en-lessac',
    name: 'Piper VITS — Lessac (INT8)',
    shortLabel: 'Piper Lessac',
    tier: 'fast',
    tierLabel: 'Fast / Lightweight',
    speedBenchmark: '~0.15x RTF · Instant mobile startup',
    engineType: 'vits',
    description:
      'Quantized INT8 neural English voice engineered for ultra-low latency and minimal RAM on Android phones and tablets.',
    lightweight: true,
    recommended: true,
    sizeLabel: '20.0 MB',
    sizeBytes: 20_971_520,
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_US-lessac-medium-int8.tar.bz2',
    speakerId: 0,
    sampleText:
      'A balanced learning rate glides smoothly into the loss valley while a huge step bounces past the minimum.',
  },
  {
    id: 'kokoro-en-v0_19',
    name: 'Kokoro-82M (INT8)',
    shortLabel: 'Kokoro-82M',
    tier: 'high-quality',
    tierLabel: 'High Quality',
    speedBenchmark: '~0.38x RTF · Studio prosody',
    engineType: 'kokoro',
    description:
      'Studio-grade natural English narration with expressive phrasing. Stays warm in memory and pre-buffers upcoming sentences.',
    sizeLabel: '98.5 MB',
    sizeBytes: 103_284_736,
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-en-v0_19.tar.bz2',
    speakerId: 0,
    sampleText:
      'Gradient descent feels like walking down a misty valley one slope-guided step at a time.',
  },
  {
    id: 'piper-en-amy',
    name: 'Piper VITS — Amy (INT8)',
    shortLabel: 'Piper Amy',
    tier: 'fast',
    tierLabel: 'Fast / Lightweight',
    speedBenchmark: '~0.16x RTF · Warm low-RAM voice',
    engineType: 'vits',
    description:
      'Warm, crisp quantized INT8 English voice with rapid sentence-by-sentence streaming on any device.',
    lightweight: true,
    sizeLabel: '20.1 MB',
    sizeBytes: 21_076_377,
    url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-en_US-amy-medium-int8.tar.bz2',
    speakerId: 0,
    sampleText:
      'Self-attention shines a direct spotlight from each query word across every key in the sequence.',
  },
];

interface NativeSherpaPlugin {
  getStatus(): Promise<VoiceRuntimeStatus>;
  warmUpModel(options?: { modelId?: string }): Promise<{
    warmed: boolean;
    modelId?: string;
    alreadyWarm?: boolean;
    loadMs?: number;
  }>;
  downloadModel(options: {
    modelId: string;
    url: string;
    engineType: VoiceEngineType;
    displayName: string;
  }): Promise<{ modelId: string; sizeBytes: number }>;
  importLocalModel(options: {
    modelId: string;
    displayName: string;
    engineType: VoiceEngineType;
    modelBase64: string;
    tokensBase64: string;
    voicesBase64?: string;
  }): Promise<{ modelId: string; sizeBytes: number }>;
  setActiveModel(options: { modelId: string | null }): Promise<{ activeModelId: string | null }>;
  deleteModel(options: { modelId: string }): Promise<{ deleted: boolean }>;
  clearAudioCache(): Promise<{ freedBytes: number }>;
  synthesizeSegment(options: {
    text: string;
    lessonId?: string;
    modelId?: string;
    speed?: number;
    speakerId?: number;
  }): Promise<{
    audioBase64: string;
    mimeType: string;
    cached: boolean;
    synthesisMs?: number;
    realTimeFactor?: number;
    engineLabel: string;
  }>;
  precacheSentences(options: {
    items: { lessonId: string; text: string }[];
    modelId?: string;
    speed?: number;
    speakerId?: number;
  }): Promise<{
    total: number;
    synthesizedNow: number;
    alreadyCached: number;
    cacheBytes: number;
  }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (data: VoiceDownloadProgress) => void,
  ): Promise<{ remove: () => Promise<void> }>;
  addListener(
    eventName: 'precacheProgress',
    listenerFunc: (data: VoicePrecacheProgress) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

const CapacitorSherpa = registerPlugin<NativeSherpaPlugin>('SherpaTts');

interface ElectronSherpaBridge {
  getStatus(): Promise<VoiceRuntimeStatus>;
  warmUpModel?(modelId?: string): Promise<{ warmed: boolean; loadMs?: number }>;
  downloadModel(params: {
    modelId: string;
    url: string;
    engineType: VoiceEngineType;
    displayName: string;
  }): Promise<{ modelId: string; sizeBytes: number }>;
  importLocalModel(params: {
    modelId: string;
    displayName: string;
    engineType: VoiceEngineType;
    modelBase64: string;
    tokensBase64: string;
    voicesBase64?: string;
  }): Promise<{ modelId: string; sizeBytes: number }>;
  setActiveModel(modelId: string | null): Promise<{ activeModelId: string | null }>;
  deleteModel(modelId: string): Promise<{ deleted: boolean }>;
  clearAudioCache(): Promise<{ freedBytes: number }>;
  synthesizeSegment(params: {
    text: string;
    lessonId?: string;
    modelId?: string;
    speed?: number;
    speakerId?: number;
  }): Promise<{
    audioBase64: string;
    mimeType: string;
    cached: boolean;
    synthesisMs?: number;
    realTimeFactor?: number;
    engineLabel: string;
  }>;
  precacheSentences?(params: {
    items: { lessonId: string; text: string }[];
    modelId?: string;
    speed?: number;
    speakerId?: number;
  }): Promise<{
    total: number;
    synthesizedNow: number;
    alreadyCached: number;
    cacheBytes: number;
  }>;
  onDownloadProgress(cb: (data: VoiceDownloadProgress) => void): () => void;
  onPrecacheProgress?(cb: (data: VoicePrecacheProgress) => void): () => void;
}

function getElectronSherpa(): ElectronSherpaBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { mlByUtsav?: { sherpa?: ElectronSherpaBridge } };
  return w.mlByUtsav?.sherpa ?? null;
}

function isAndroidNative(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/**
 * Splits narration prose into clean, short sentences so sentence 1 synthesizes
 * and starts playing immediately while subsequent sentences pre-buffer in parallel.
 */
export function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const raw = cleaned.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [cleaned];
  const merged: string[] = [];
  for (const part of raw) {
    const s = part.trim();
    if (!s) continue;
    if (merged.length > 0 && s.length < 24) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${s}`;
    } else {
      merged.push(s);
    }
  }
  return merged.length > 0 ? merged : [cleaned];
}

// ── Web local storage / IndexedDB fallback ──

const WEB_META_KEY = 'ml_by_utsav_web_voices_v1';
const WEB_ACTIVE_KEY = 'ml_by_utsav_active_voice_v1';
const IDB_NAME = 'ml_by_utsav_voice_blobs';
const IDB_STORE = 'models';

function openVoiceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openVoiceDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openVoiceDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function readWebInstalled(): InstalledVoiceModel[] {
  try {
    const raw = window.localStorage.getItem(WEB_META_KEY);
    return raw ? (JSON.parse(raw) as InstalledVoiceModel[]) : [];
  } catch {
    return [];
  }
}

function writeWebInstalled(models: InstalledVoiceModel[]): void {
  try {
    window.localStorage.setItem(WEB_META_KEY, JSON.stringify(models));
  } catch {
    // ignore
  }
}

function readWebActive(): string | null {
  try {
    return window.localStorage.getItem(WEB_ACTIVE_KEY) || null;
  } catch {
    return null;
  }
}

function writeWebActive(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(WEB_ACTIVE_KEY, id);
    else window.localStorage.removeItem(WEB_ACTIVE_KEY);
  } catch {
    // ignore
  }
}

// ── Reactive state & latest synthesis benchmark ──

const statusListeners = new Set<(status: VoiceRuntimeStatus) => void>();
let cachedStatus: VoiceRuntimeStatus | null = null;
let lastBenchmark: VoiceBenchmarkSnapshot | null = null;

export function getLastVoiceBenchmark(): VoiceBenchmarkSnapshot | null {
  return lastBenchmark;
}

export function subscribeVoiceStatus(listener: (status: VoiceRuntimeStatus) => void): () => void {
  statusListeners.add(listener);
  if (cachedStatus) listener(cachedStatus);
  return () => {
    statusListeners.delete(listener);
  };
}

function broadcastStatus(status: VoiceRuntimeStatus): void {
  cachedStatus = status;
  for (const l of statusListeners) {
    l(status);
  }
}

export function getCachedVoiceStatus(): VoiceRuntimeStatus | null {
  return cachedStatus;
}

export function getActiveVoiceLabel(status: VoiceRuntimeStatus | null): {
  label: string;
  isNeural: boolean;
} {
  if (!status || !status.activeModelId) {
    return { label: 'Fallback TTS', isNeural: false };
  }
  const installed = status.installedModels.find((m) => m.id === status.activeModelId);
  const catalog = VOICE_CATALOG.find((c) => c.id === status.activeModelId);
  const name = catalog?.shortLabel ?? installed?.displayName ?? status.activeModelId;
  if (status.platform === 'android' || status.platform === 'desktop') {
    return { label: `Sherpa-ONNX: ${name}`, isNeural: true };
  }
  return { label: `Sherpa-ONNX Ready: ${name}`, isNeural: true };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function base64ToBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export async function fileToBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function warmUpVoiceModel(modelId?: string): Promise<void> {
  try {
    if (isAndroidNative()) {
      await CapacitorSherpa.warmUpModel(modelId ? { modelId } : undefined);
      await refreshVoiceStatus();
      return;
    }
    const elec = getElectronSherpa();
    if (elec?.warmUpModel) {
      await elec.warmUpModel(modelId);
    }
  } catch {
    // Non-fatal warmup
  }
}

export async function refreshVoiceStatus(): Promise<VoiceRuntimeStatus> {
  let status: VoiceRuntimeStatus;

  if (isAndroidNative()) {
    status = await CapacitorSherpa.getStatus();
  } else {
    const elec = getElectronSherpa();
    if (elec) {
      status = await elec.getStatus();
    } else {
      const installed = readWebInstalled();
      const active = readWebActive();
      const validActive = active && installed.some((m) => m.id === active) ? active : null;
      const modelsBytes = installed.reduce((s, m) => s + m.sizeBytes, 0);
      status = {
        runtimeAvailable: false,
        platform: 'web',
        activeModelId: validActive,
        modelWarmed: false,
        installedModels: installed,
        modelsBytes,
        cacheBytes: 0,
        cachedSegments: 0,
        totalStorageBytes: modelsBytes,
      };
    }
  }

  broadcastStatus(status);
  return status;
}

export async function downloadVoiceModel(
  entry: VoiceCatalogEntry,
  onProgress?: (p: VoiceDownloadProgress) => void,
): Promise<VoiceRuntimeStatus> {
  if (isAndroidNative()) {
    let handle: { remove: () => Promise<void> } | null = null;
    if (onProgress) {
      handle = await CapacitorSherpa.addListener('downloadProgress', (data) => {
        if (data.modelId === entry.id) onProgress(data);
      });
    }
    try {
      await CapacitorSherpa.downloadModel({
        modelId: entry.id,
        url: entry.url,
        engineType: entry.engineType,
        displayName: entry.shortLabel,
      });
    } finally {
      await handle?.remove();
    }
    return refreshVoiceStatus();
  }

  const elec = getElectronSherpa();
  if (elec) {
    const unsub = onProgress
      ? elec.onDownloadProgress((data) => {
          if (data.modelId === entry.id) onProgress(data);
        })
      : undefined;
    try {
      await elec.downloadModel({
        modelId: entry.id,
        url: entry.url,
        engineType: entry.engineType,
        displayName: entry.shortLabel,
      });
    } finally {
      unsub?.();
    }
    return refreshVoiceStatus();
  }

  onProgress?.({
    modelId: entry.id,
    phase: 'downloading',
    percent: 15,
    downloadedBytes: 0,
    totalBytes: entry.sizeBytes,
  });

  try {
    const res = await fetch(entry.url, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      onProgress?.({
        modelId: entry.id,
        phase: 'extracting',
        percent: 85,
        downloadedBytes: blob.size,
        totalBytes: blob.size,
      });
      await idbPut(entry.id, blob);
      const list = readWebInstalled().filter((m) => m.id !== entry.id);
      list.push({
        id: entry.id,
        displayName: entry.shortLabel,
        engineType: entry.engineType,
        sizeBytes: blob.size,
      });
      writeWebInstalled(list);
      if (!readWebActive()) writeWebActive(entry.id);
      onProgress?.({
        modelId: entry.id,
        phase: 'ready',
        percent: 100,
        downloadedBytes: blob.size,
        totalBytes: blob.size,
      });
      return refreshVoiceStatus();
    }
  } catch {
    // GitHub releases block browser CORS
  }

  throw new Error(
    'Direct browser downloads are blocked by GitHub CORS. Use the offline Android APK or Desktop installer for 1-tap Sherpa-ONNX downloads, or import your local .onnx + tokens.txt files below.',
  );
}

export async function importLocalVoiceModel(params: {
  displayName: string;
  engineType: VoiceEngineType;
  modelFile: File;
  tokensFile: File;
  voicesFile?: File | null;
}): Promise<VoiceRuntimeStatus> {
  const slug =
    'local-' +
    params.displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') +
    '-' +
    Date.now().toString(36).slice(-4);

  if (isAndroidNative()) {
    const [modelBase64, tokensBase64, voicesBase64] = await Promise.all([
      fileToBase64(params.modelFile),
      fileToBase64(params.tokensFile),
      params.voicesFile ? fileToBase64(params.voicesFile) : Promise.resolve(undefined),
    ]);
    await CapacitorSherpa.importLocalModel({
      modelId: slug,
      displayName: params.displayName,
      engineType: params.engineType,
      modelBase64,
      tokensBase64,
      voicesBase64,
    });
    return refreshVoiceStatus();
  }

  const elec = getElectronSherpa();
  if (elec) {
    const [modelBase64, tokensBase64, voicesBase64] = await Promise.all([
      fileToBase64(params.modelFile),
      fileToBase64(params.tokensFile),
      params.voicesFile ? fileToBase64(params.voicesFile) : Promise.resolve(undefined),
    ]);
    await elec.importLocalModel({
      modelId: slug,
      displayName: params.displayName,
      engineType: params.engineType,
      modelBase64,
      tokensBase64,
      voicesBase64,
    });
    return refreshVoiceStatus();
  }

  const totalBytes =
    params.modelFile.size + params.tokensFile.size + (params.voicesFile?.size ?? 0);
  await idbPut(slug, {
    model: params.modelFile,
    tokens: params.tokensFile,
    voices: params.voicesFile ?? null,
  });
  const list = readWebInstalled().filter((m) => m.id !== slug);
  list.push({
    id: slug,
    displayName: params.displayName,
    engineType: params.engineType,
    sizeBytes: totalBytes,
    isLocalImport: true,
  });
  writeWebInstalled(list);
  writeWebActive(slug);
  return refreshVoiceStatus();
}

export async function setActiveVoiceModel(modelId: string | null): Promise<VoiceRuntimeStatus> {
  if (isAndroidNative()) {
    await CapacitorSherpa.setActiveModel({ modelId });
    return refreshVoiceStatus();
  }
  const elec = getElectronSherpa();
  if (elec) {
    await elec.setActiveModel(modelId);
    return refreshVoiceStatus();
  }
  writeWebActive(modelId);
  return refreshVoiceStatus();
}

export async function deleteVoiceModel(modelId: string): Promise<VoiceRuntimeStatus> {
  if (isAndroidNative()) {
    await CapacitorSherpa.deleteModel({ modelId });
    return refreshVoiceStatus();
  }
  const elec = getElectronSherpa();
  if (elec) {
    await elec.deleteModel(modelId);
    return refreshVoiceStatus();
  }
  await idbDelete(modelId).catch(() => {});
  const remaining = readWebInstalled().filter((m) => m.id !== modelId);
  writeWebInstalled(remaining);
  if (readWebActive() === modelId) {
    writeWebActive(remaining[0]?.id ?? null);
  }
  return refreshVoiceStatus();
}

export async function clearVoiceAudioCache(): Promise<VoiceRuntimeStatus> {
  if (isAndroidNative()) {
    await CapacitorSherpa.clearAudioCache();
    return refreshVoiceStatus();
  }
  const elec = getElectronSherpa();
  if (elec) {
    await elec.clearAudioCache();
    return refreshVoiceStatus();
  }
  return refreshVoiceStatus();
}

export async function synthesizeWithSherpa(params: {
  text: string;
  lessonId?: string;
  modelId?: string;
  speed?: number;
  speakerId?: number;
}): Promise<SynthesizedSegmentResult | null> {
  if (isAndroidNative()) {
    try {
      const res = await CapacitorSherpa.synthesizeSegment({
        text: params.text,
        lessonId: params.lessonId ?? 'global',
        modelId: params.modelId,
        speed: params.speed ?? 1.0,
        speakerId: params.speakerId ?? 0,
      });
      const synthesisMs = res.synthesisMs ?? 0;
      const realTimeFactor = res.realTimeFactor ?? 0;
      lastBenchmark = {
        modelId: params.modelId ?? cachedStatus?.activeModelId ?? 'active',
        engineLabel: res.engineLabel,
        synthesisMs,
        realTimeFactor,
        cached: res.cached,
        measuredAt: new Date().toISOString(),
      };
      return {
        audioUrl: base64ToBlobUrl(res.audioBase64, res.mimeType || 'audio/wav'),
        cached: res.cached,
        synthesisMs,
        realTimeFactor,
        engineLabel: res.engineLabel,
        revokeAfterUse: true,
      };
    } catch {
      return null;
    }
  }

  const elec = getElectronSherpa();
  if (elec) {
    try {
      const res = await elec.synthesizeSegment({
        text: params.text,
        lessonId: params.lessonId ?? 'global',
        modelId: params.modelId,
        speed: params.speed ?? 1.0,
        speakerId: params.speakerId ?? 0,
      });
      const synthesisMs = res.synthesisMs ?? 0;
      const realTimeFactor = res.realTimeFactor ?? 0;
      lastBenchmark = {
        modelId: params.modelId ?? cachedStatus?.activeModelId ?? 'active',
        engineLabel: res.engineLabel,
        synthesisMs,
        realTimeFactor,
        cached: res.cached,
        measuredAt: new Date().toISOString(),
      };
      return {
        audioUrl: base64ToBlobUrl(res.audioBase64, res.mimeType || 'audio/wav'),
        cached: res.cached,
        synthesisMs,
        realTimeFactor,
        engineLabel: res.engineLabel,
        revokeAfterUse: true,
      };
    } catch {
      return null;
    }
  }

  return null;
}

export async function precacheChapterSentences(
  items: { lessonId: string; text: string }[],
  onProgress?: (p: VoicePrecacheProgress) => void,
): Promise<{ total: number; synthesizedNow: number; alreadyCached: number }> {
  if (isAndroidNative()) {
    let handle: { remove: () => Promise<void> } | null = null;
    if (onProgress) {
      handle = await CapacitorSherpa.addListener('precacheProgress', onProgress);
    }
    try {
      const res = await CapacitorSherpa.precacheSentences({ items, speed: 1.0, speakerId: 0 });
      await refreshVoiceStatus();
      return {
        total: res.total,
        synthesizedNow: res.synthesizedNow,
        alreadyCached: res.alreadyCached,
      };
    } finally {
      await handle?.remove();
    }
  }

  const elec = getElectronSherpa();
  if (elec?.precacheSentences) {
    const unsub = onProgress ? elec.onPrecacheProgress?.(onProgress) : undefined;
    try {
      const res = await elec.precacheSentences({ items, speed: 1.0, speakerId: 0 });
      await refreshVoiceStatus();
      return {
        total: res.total,
        synthesizedNow: res.synthesizedNow,
        alreadyCached: res.alreadyCached,
      };
    } finally {
      unsub?.();
    }
  }

  throw new Error(
    'Offline chapter WAV pre-caching requires a downloaded Sherpa-ONNX voice inside the native Android APK or Desktop app.',
  );
}

export async function playVoiceSamplePreview(params: {
  modelId?: string;
  sampleText: string;
  speakerId?: number;
}): Promise<{ engineUsed: string; synthesisMs?: number; realTimeFactor?: number; cached?: boolean }> {
  const synth = await synthesizeWithSherpa({
    text: params.sampleText,
    lessonId: 'sample-preview',
    modelId: params.modelId,
    speed: 1.0,
    speakerId: params.speakerId ?? 0,
  });

  if (synth) {
    await new Promise<void>((resolve) => {
      const audio = new Audio(synth.audioUrl);
      audio.onended = () => {
        if (synth.revokeAfterUse) URL.revokeObjectURL(synth.audioUrl);
        resolve();
      };
      audio.onerror = () => {
        if (synth.revokeAfterUse) URL.revokeObjectURL(synth.audioUrl);
        resolve();
      };
      void audio.play().catch(() => {
        if (synth.revokeAfterUse) URL.revokeObjectURL(synth.audioUrl);
        resolve();
      });
    });
    return {
      engineUsed: synth.engineLabel,
      synthesisMs: synth.synthesisMs,
      realTimeFactor: synth.realTimeFactor,
      cached: synth.cached,
    };
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    await new Promise<void>((resolve) => {
      const utt = new SpeechSynthesisUtterance(params.sampleText);
      utt.rate = 1.02;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /natural|neural|aria|guy|samantha|google us english/i.test(v.name)) ??
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) utt.voice = preferred;
      utt.onend = () => resolve();
      utt.onerror = () => resolve();
      window.speechSynthesis.speak(utt);
    });
    return { engineUsed: 'Fallback TTS' };
  }

  return { engineUsed: 'Visual Only' };
}
