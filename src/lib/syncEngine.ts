import { Capacitor, registerPlugin } from '@capacitor/core';
import type { LessonId, LessonStage } from '../types/lesson';
import {
  type AdaptiveStore,
  type ConceptAdaptiveState,
  type SrsCardState,
} from './adaptiveEngine';
import {
  DEFAULT_COMPANION_SETTINGS,
  type CompanionSettings,
} from './companionStore';
import { APP_VERSION, SYNC_SCHEMA_VERSION } from './appVersion';

export interface LastVisitedLesson {
  lessonId: LessonId;
  lessonTitle: string;
  stageNumber: number;
  stageTitle: string;
  orderIndex: number;
  stage: LessonStage;
  updatedAt: string;
}

export interface MlProgressPayload {
  schemaVersion: number;
  appVersion: string;
  deviceId: string;
  deviceName: string;
  updatedAt: string;
  lastVisited?: LastVisitedLesson;
  adaptiveStore: AdaptiveStore;
  companionSettings: CompanionSettings;
}

export interface DiscoveredPeer {
  deviceId: string;
  deviceName: string;
  host: string;
  port: number;
  platform: string;
  paired: boolean;
  lastSeenAt: string;
}

export interface TrustedPeer {
  deviceId: string;
  deviceName: string;
  platform: string;
  lastSyncedAt?: string;
}

export interface LanSyncStatus {
  supported: boolean;
  platform: 'android' | 'desktop' | 'web';
  enabled: boolean;
  deviceId: string;
  deviceName: string;
  port: number;
  localIp?: string;
  pairingPin: string;
  discoveredPeers: DiscoveredPeer[];
  trustedPeers: TrustedPeer[];
  lastSyncedPeerName?: string;
  lastSyncedAt?: string;
}

export interface SyncPreferences {
  autoSyncWifi: boolean;
  deviceName: string;
  cloudFolderName?: string;
  lastCloudSyncedAt?: string;
  lastSyncedPeerName?: string;
  lastSyncedAt?: string;
}

const DEVICE_ID_KEY = 'ml_by_utsav_device_id_v1';
const SYNC_PREFS_KEY = 'ml_by_utsav_sync_prefs_v1';
const LAST_VISITED_KEY = 'ml_by_utsav_last_visited_v1';

function defaultDeviceName(): string {
  if (typeof navigator === 'undefined') return 'ML Studio Device';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android Device';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Mac/i.test(ua)) return 'Mac Studio';
  if (/Linux/i.test(ua)) return 'Linux Desktop';
  return 'Web Browser';
}

export function getOrCreateDeviceId(storage?: Storage): string {
  const st = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (st) {
    const existing = st.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
  }
  const fresh =
    'dev-' +
    Math.random().toString(36).slice(2, 10) +
    '-' +
    Date.now().toString(36).slice(-4);
  try {
    st?.setItem(DEVICE_ID_KEY, fresh);
  } catch {
    // ignore
  }
  return fresh;
}

export function loadSyncPreferences(storage?: Storage): SyncPreferences {
  const st = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try {
    const raw = st?.getItem(SYNC_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SyncPreferences>;
      return {
        autoSyncWifi: parsed.autoSyncWifi ?? true,
        deviceName: parsed.deviceName || defaultDeviceName(),
        cloudFolderName: parsed.cloudFolderName,
        lastCloudSyncedAt: parsed.lastCloudSyncedAt,
        lastSyncedPeerName: parsed.lastSyncedPeerName,
        lastSyncedAt: parsed.lastSyncedAt,
      };
    }
  } catch {
    // ignore
  }
  return {
    autoSyncWifi: true,
    deviceName: defaultDeviceName(),
  };
}

export function saveSyncPreferences(prefs: SyncPreferences, storage?: Storage): void {
  const st = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try {
    st?.setItem(SYNC_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadLastVisited(storage?: Storage): LastVisitedLesson | null {
  const st = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try {
    const raw = st?.getItem(LAST_VISITED_KEY);
    return raw ? (JSON.parse(raw) as LastVisitedLesson) : null;
  } catch {
    return null;
  }
}

export function saveLastVisited(item: LastVisitedLesson, storage?: Storage): void {
  const st = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  try {
    st?.setItem(LAST_VISITED_KEY, JSON.stringify(item));
  } catch {
    // ignore
  }
}

export function buildProgressPayload(params: {
  adaptiveStore: AdaptiveStore;
  companionSettings: CompanionSettings;
  lastVisited?: LastVisitedLesson | null;
  deviceId?: string;
  deviceName?: string;
  now?: Date;
}): MlProgressPayload {
  const prefs = loadSyncPreferences();
  return {
    schemaVersion: SYNC_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    deviceId: params.deviceId ?? getOrCreateDeviceId(),
    deviceName: params.deviceName ?? prefs.deviceName,
    updatedAt: (params.now ?? new Date()).toISOString(),
    lastVisited: params.lastVisited ?? loadLastVisited() ?? undefined,
    adaptiveStore: params.adaptiveStore,
    companionSettings: params.companionSettings,
  };
}

function isoTimeMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function mergeCard(a: SrsCardState | undefined, b: SrsCardState | undefined): SrsCardState {
  if (!a) return b!;
  if (!b) return a;
  const tA = isoTimeMs(a.lastReviewedAt);
  const tB = isoTimeMs(b.lastReviewedAt);
  const newer = tB > tA ? b : a;
  const older = tB > tA ? a : b;
  // Preserve highest achieved interval/repetitions when both reviews happened on the same day
  const sameWindow = Math.abs(tA - tB) < 6 * 60 * 60 * 1000;
  if (sameWindow) {
    return {
      ...newer,
      repetitions: Math.max(a.repetitions, b.repetitions),
      intervalDays: Math.max(a.intervalDays, b.intervalDays),
      easeFactor: Math.max(a.easeFactor, b.easeFactor),
      lapses: Math.max(a.lapses, b.lapses),
      nextReviewAt:
        isoTimeMs(a.nextReviewAt) >= isoTimeMs(b.nextReviewAt)
          ? a.nextReviewAt
          : b.nextReviewAt,
    };
  }
  // Last-write-wins while never discarding completed repetition history completely
  return {
    ...newer,
    repetitions: Math.max(newer.repetitions, Math.floor(older.repetitions * 0.8)),
  };
}

function mergeConcept(
  a: ConceptAdaptiveState | undefined,
  b: ConceptAdaptiveState | undefined,
): ConceptAdaptiveState {
  if (!a) return b!;
  if (!b) return a;
  const tA = isoTimeMs(a.lastUpdatedAt);
  const tB = isoTimeMs(b.lastUpdatedAt);
  const newer = tB > tA ? b : a;
  const older = tB > tA ? a : b;

  // Merge errorPatterns by keeping the highest recorded misconception count per tag
  const errorPatterns: Record<string, number> = { ...older.errorPatterns };
  for (const [tag, count] of Object.entries(newer.errorPatterns)) {
    errorPatterns[tag] = Math.max(errorPatterns[tag] ?? 0, count);
  }

  return {
    ...newer,
    // Highest-mastery preservation so switching devices never regresses learned progress
    masteryScore: Math.max(a.masteryScore, b.masteryScore),
    confidenceStability: Math.max(a.confidenceStability, b.confidenceStability),
    easeFactor: Math.max(a.easeFactor, b.easeFactor),
    intervalDays: Math.max(a.intervalDays, b.intervalDays),
    attempts: Math.max(a.attempts, b.attempts),
    correctAttempts: Math.max(a.correctAttempts, b.correctAttempts),
    errorPatterns,
    // Keep newer flag state (if newer device cleared the refresher, honor the clear)
    flaggedByDependent: newer.flaggedByDependent,
  };
}

/**
 * Conflict-free cross-device merge:
 * Combines timestamped last-write-wins with highest-mastery preservation per lesson & card,
 * unioning completed stages and deduplicating recent activity history.
 */
export function mergeProgressPayloads(
  local: MlProgressPayload,
  remote: MlProgressPayload,
): {
  merged: MlProgressPayload;
  changedLessons: number;
  mergedCardsCount: number;
} {
  const cards: Record<string, SrsCardState> = {};
  const cardIds = new Set([
    ...Object.keys(local.adaptiveStore.cards ?? {}),
    ...Object.keys(remote.adaptiveStore.cards ?? {}),
  ]);
  for (const id of cardIds) {
    cards[id] = mergeCard(local.adaptiveStore.cards?.[id], remote.adaptiveStore.cards?.[id]);
  }

  const completedStages: Record<string, string[]> = {};
  const stageLessonIds = new Set([
    ...Object.keys(local.adaptiveStore.completedStages ?? {}),
    ...Object.keys(remote.adaptiveStore.completedStages ?? {}),
  ]);
  for (const lid of stageLessonIds) {
    const union = new Set([
      ...(local.adaptiveStore.completedStages?.[lid] ?? []),
      ...(remote.adaptiveStore.completedStages?.[lid] ?? []),
    ]);
    completedStages[lid] = Array.from(union);
  }

  const concepts: Record<LessonId, ConceptAdaptiveState> = {};
  const conceptIds = new Set([
    ...Object.keys(local.adaptiveStore.concepts ?? {}),
    ...Object.keys(remote.adaptiveStore.concepts ?? {}),
  ]);
  let changedLessons = 0;
  for (const lid of conceptIds) {
    const prev = local.adaptiveStore.concepts?.[lid];
    const next = mergeConcept(prev, remote.adaptiveStore.concepts?.[lid]);
    concepts[lid] = next;
    if (
      !prev ||
      next.masteryScore !== prev.masteryScore ||
      next.attempts !== prev.attempts
    ) {
      changedLessons++;
    }
  }

  // Deduplicate & chronologically sort recent history
  const histMap = new Map<string, AdaptiveStore['recentHistory'][number]>();
  for (const item of [
    ...(local.adaptiveStore.recentHistory ?? []),
    ...(remote.adaptiveStore.recentHistory ?? []),
  ]) {
    histMap.set(`${item.timestamp}|${item.itemId}|${item.quality}`, item);
  }
  const recentHistory = Array.from(histMap.values())
    .sort((a, b) => isoTimeMs(a.timestamp) - isoTimeMs(b.timestamp))
    .slice(-120);

  // Pick most recent lastVisited across devices
  const lastVisited =
    isoTimeMs(remote.lastVisited?.updatedAt) > isoTimeMs(local.lastVisited?.updatedAt)
      ? remote.lastVisited
      : local.lastVisited ?? remote.lastVisited;

  // Pick newer companion settings
  const companionSettings =
    isoTimeMs(remote.updatedAt) > isoTimeMs(local.updatedAt) && remote.companionSettings
      ? remote.companionSettings
      : local.companionSettings ?? DEFAULT_COMPANION_SETTINGS;

  const merged: MlProgressPayload = {
    schemaVersion: SYNC_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    deviceId: local.deviceId,
    deviceName: local.deviceName,
    updatedAt: new Date(
      Math.max(isoTimeMs(local.updatedAt), isoTimeMs(remote.updatedAt), Date.now()),
    ).toISOString(),
    lastVisited,
    adaptiveStore: {
      version: 1,
      adaptiveVersion: 2,
      cards,
      completedStages,
      concepts,
      recentHistory,
    },
    companionSettings,
  };

  return {
    merged,
    changedLessons,
    mergedCardsCount: Object.keys(cards).length,
  };
}

export function parseProgressJson(rawText: string): MlProgressPayload {
  const parsed = JSON.parse(rawText) as Partial<MlProgressPayload>;
  if (!parsed || typeof parsed !== 'object' || !parsed.adaptiveStore) {
    throw new Error('Invalid ml-progress.json file format.');
  }
  return {
    schemaVersion: parsed.schemaVersion ?? 1,
    appVersion: parsed.appVersion ?? APP_VERSION,
    deviceId: parsed.deviceId ?? 'imported-device',
    deviceName: parsed.deviceName ?? 'Imported Backup',
    updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    lastVisited: parsed.lastVisited,
    adaptiveStore: {
      version: 1,
      adaptiveVersion: 2,
      cards: parsed.adaptiveStore.cards ?? {},
      completedStages: parsed.adaptiveStore.completedStages ?? {},
      concepts: parsed.adaptiveStore.concepts ?? {},
      recentHistory: Array.isArray(parsed.adaptiveStore.recentHistory)
        ? parsed.adaptiveStore.recentHistory
        : [],
    },
    companionSettings: parsed.companionSettings ?? DEFAULT_COMPANION_SETTINGS,
  };
}

export function triggerDownloadProgressFile(payload: MlProgressPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ml-progress.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Cloud Folder Auto-Sync (File System Access API on Web/Desktop + Android SAF) ──

interface FsFileHandle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}

interface FsDirectoryHandle {
  name: string;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FsFileHandle>;
}

let linkedDirectoryHandle: FsDirectoryHandle | null = null;

export function supportsCloudFolderPicker(): boolean {
  if (isAndroidNative()) return true;
  if (typeof window === 'undefined') return false;
  return 'showDirectoryPicker' in window;
}

export function hasActiveCloudFolderHandle(): boolean {
  return Boolean(linkedDirectoryHandle) || isAndroidNative();
}

export async function linkAndSyncCloudFolder(
  localPayload: MlProgressPayload,
): Promise<{ folderName: string; merged: MlProgressPayload; changedLessons: number }> {
  if (isAndroidNative()) {
    const res = await CapacitorLanSync.linkCloudDocument({
      payloadJson: JSON.stringify(localPayload, null, 2),
    });
    const mergedRes = res.remoteJson
      ? mergeProgressPayloads(localPayload, parseProgressJson(res.remoteJson))
      : { merged: localPayload, changedLessons: 0, mergedCardsCount: 0 };
    await CapacitorLanSync.writeCloudDocument({
      payloadJson: JSON.stringify(mergedRes.merged, null, 2),
    });
    return {
      folderName: res.displayName || 'Cloud Sync File (SAF)',
      merged: mergedRes.merged,
      changedLessons: mergedRes.changedLessons,
    };
  }

  const picker = (window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: 'readwrite' }) => Promise<FsDirectoryHandle>;
  }).showDirectoryPicker;

  if (!picker) {
    throw new Error(
      'This browser does not support File System Access API. Use Export/Import ml-progress.json below or open in Chrome, Edge, Desktop, or Android.',
    );
  }

  const dirHandle = await picker({ mode: 'readwrite' });
  linkedDirectoryHandle = dirHandle;

  const fileHandle = await dirHandle.getFileHandle('ml-progress.json', { create: true });
  const existingFile = await fileHandle.getFile();
  const existingText = (await existingFile.text()).trim();

  let merged = localPayload;
  let changedLessons = 0;

  if (existingText.length > 2) {
    try {
      const remote = parseProgressJson(existingText);
      const res = mergeProgressPayloads(localPayload, remote);
      merged = res.merged;
      changedLessons = res.changedLessons;
    } catch {
      // Overwrite empty/corrupt file cleanly
    }
  }

  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(merged, null, 2));
  await writable.close();

  const prefs = loadSyncPreferences();
  saveSyncPreferences({
    ...prefs,
    cloudFolderName: dirHandle.name,
    lastCloudSyncedAt: new Date().toISOString(),
  });

  return { folderName: dirHandle.name, merged, changedLessons };
}

export async function syncLinkedCloudFolder(
  localPayload: MlProgressPayload,
): Promise<{ merged: MlProgressPayload; changedLessons: number } | null> {
  if (isAndroidNative()) {
    try {
      const readRes = await CapacitorLanSync.readCloudDocument();
      if (!readRes.linked) return null;
      let merged = localPayload;
      let changedLessons = 0;
      if (readRes.remoteJson && readRes.remoteJson.trim().length > 2) {
        const res = mergeProgressPayloads(localPayload, parseProgressJson(readRes.remoteJson));
        merged = res.merged;
        changedLessons = res.changedLessons;
      }
      await CapacitorLanSync.writeCloudDocument({
        payloadJson: JSON.stringify(merged, null, 2),
      });
      return { merged, changedLessons };
    } catch {
      return null;
    }
  }

  if (!linkedDirectoryHandle) return null;
  try {
    const fileHandle = await linkedDirectoryHandle.getFileHandle('ml-progress.json', {
      create: true,
    });
    const existingText = (await (await fileHandle.getFile()).text()).trim();
    let merged = localPayload;
    let changedLessons = 0;
    if (existingText.length > 2) {
      const res = mergeProgressPayloads(localPayload, parseProgressJson(existingText));
      merged = res.merged;
      changedLessons = res.changedLessons;
    }
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(merged, null, 2));
    await writable.close();

    const prefs = loadSyncPreferences();
    saveSyncPreferences({
      ...prefs,
      lastCloudSyncedAt: new Date().toISOString(),
    });
    return { merged, changedLessons };
  } catch {
    return null;
  }
}

// ── Automatic Same-Wi-Fi LAN Sync (Desktop Electron mDNS <-> Android NSD) ──

interface NativeLanSyncPlugin {
  startService(options: {
    deviceId: string;
    deviceName: string;
    autoSync: boolean;
    payloadJson: string;
  }): Promise<LanSyncStatus>;
  stopService(): Promise<void>;
  getStatus(): Promise<LanSyncStatus>;
  updateLocalProgress(options: { payloadJson: string }): Promise<void>;
  pairWithPeer(options: {
    host: string;
    port: number;
    pin: string;
    deviceId?: string;
    deviceName?: string;
  }): Promise<{ paired: boolean; peerName: string; remoteJson?: string }>;
  syncWithPeer(options: {
    host: string;
    port: number;
    deviceId: string;
    payloadJson: string;
  }): Promise<{ synced: boolean; peerName: string; remoteJson?: string }>;
  unpairPeer(options: { deviceId: string }): Promise<void>;
  linkCloudDocument(options: { payloadJson: string }): Promise<{
    displayName: string;
    remoteJson?: string;
  }>;
  readCloudDocument(): Promise<{ linked: boolean; remoteJson?: string }>;
  writeCloudDocument(options: { payloadJson: string }): Promise<void>;
  addListener(
    eventName: 'syncEvent',
    listenerFunc: (data: {
      type: 'peer-discovered' | 'progress-received' | 'status-updated';
      peerName?: string;
      remoteJson?: string;
      status?: LanSyncStatus;
    }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

const CapacitorLanSync = registerPlugin<NativeLanSyncPlugin>('LanSync');

interface ElectronLanSyncBridge {
  startService(params: {
    deviceId: string;
    deviceName: string;
    autoSync: boolean;
    payloadJson: string;
  }): Promise<LanSyncStatus>;
  stopService(): Promise<void>;
  getStatus(): Promise<LanSyncStatus>;
  updateLocalProgress(payloadJson: string): Promise<void>;
  pairWithPeer(params: {
    host: string;
    port: number;
    pin: string;
    deviceId?: string;
    deviceName?: string;
  }): Promise<{ paired: boolean; peerName: string; remoteJson?: string }>;
  syncWithPeer(params: {
    host: string;
    port: number;
    deviceId: string;
    payloadJson: string;
  }): Promise<{ synced: boolean; peerName: string; remoteJson?: string }>;
  unpairPeer(deviceId: string): Promise<void>;
  onSyncEvent(
    cb: (data: {
      type: 'peer-discovered' | 'progress-received' | 'status-updated';
      peerName?: string;
      remoteJson?: string;
      status?: LanSyncStatus;
    }) => void,
  ): () => void;
}

function getElectronLanSync(): ElectronLanSyncBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { mlByUtsav?: { lanSync?: ElectronLanSyncBridge } };
  return w.mlByUtsav?.lanSync ?? null;
}

function isAndroidNative(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function startLanSyncService(params: {
  payload: MlProgressPayload;
  autoSync: boolean;
}): Promise<LanSyncStatus> {
  const payloadJson = JSON.stringify(params.payload);
  if (isAndroidNative()) {
    return CapacitorLanSync.startService({
      deviceId: params.payload.deviceId,
      deviceName: params.payload.deviceName,
      autoSync: params.autoSync,
      payloadJson,
    });
  }
  const elec = getElectronLanSync();
  if (elec) {
    return elec.startService({
      deviceId: params.payload.deviceId,
      deviceName: params.payload.deviceName,
      autoSync: params.autoSync,
      payloadJson,
    });
  }
  return {
    supported: false,
    platform: 'web',
    enabled: false,
    deviceId: params.payload.deviceId,
    deviceName: params.payload.deviceName,
    port: 0,
    pairingPin: '----',
    discoveredPeers: [],
    trustedPeers: [],
  };
}

export async function stopLanSyncService(): Promise<void> {
  if (isAndroidNative()) {
    await CapacitorLanSync.stopService();
    return;
  }
  const elec = getElectronLanSync();
  if (elec) await elec.stopService();
}

export async function getLanSyncStatus(fallbackPayload: MlProgressPayload): Promise<LanSyncStatus> {
  if (isAndroidNative()) {
    try {
      return await CapacitorLanSync.getStatus();
    } catch {
      // fall through
    }
  }
  const elec = getElectronLanSync();
  if (elec) {
    try {
      return await elec.getStatus();
    } catch {
      // fall through
    }
  }
  return {
    supported: false,
    platform: 'web',
    enabled: false,
    deviceId: fallbackPayload.deviceId,
    deviceName: fallbackPayload.deviceName,
    port: 0,
    pairingPin: '----',
    discoveredPeers: [],
    trustedPeers: [],
  };
}

export async function pushProgressToLanSync(payload: MlProgressPayload): Promise<void> {
  const payloadJson = JSON.stringify(payload);
  if (isAndroidNative()) {
    await CapacitorLanSync.updateLocalProgress({ payloadJson }).catch(() => {});
    return;
  }
  const elec = getElectronLanSync();
  if (elec) {
    await elec.updateLocalProgress(payloadJson).catch(() => {});
  }
}

export async function pairLanPeer(params: {
  host: string;
  port: number;
  pin: string;
  deviceId?: string;
  deviceName?: string;
}): Promise<{ paired: boolean; peerName: string; remoteJson?: string }> {
  if (isAndroidNative()) {
    return CapacitorLanSync.pairWithPeer(params);
  }
  const elec = getElectronLanSync();
  if (elec) {
    return elec.pairWithPeer(params);
  }
  throw new Error('LAN Wi-Fi pairing is available inside the Desktop and Android apps.');
}

export async function syncWithLanPeer(params: {
  host: string;
  port: number;
  deviceId: string;
  payload: MlProgressPayload;
}): Promise<{ synced: boolean; peerName: string; remoteJson?: string }> {
  const payloadJson = JSON.stringify(params.payload);
  if (isAndroidNative()) {
    return CapacitorLanSync.syncWithPeer({
      host: params.host,
      port: params.port,
      deviceId: params.deviceId,
      payloadJson,
    });
  }
  const elec = getElectronLanSync();
  if (elec) {
    return elec.syncWithPeer({
      host: params.host,
      port: params.port,
      deviceId: params.deviceId,
      payloadJson,
    });
  }
  throw new Error('LAN Wi-Fi sync is available inside the Desktop and Android apps.');
}

export async function unpairLanPeer(deviceId: string): Promise<void> {
  if (isAndroidNative()) {
    await CapacitorLanSync.unpairPeer({ deviceId });
    return;
  }
  const elec = getElectronLanSync();
  if (elec) await elec.unpairPeer(deviceId);
}

export function subscribeLanSyncEvents(
  cb: (evt: {
    type: 'peer-discovered' | 'progress-received' | 'status-updated';
    peerName?: string;
    remoteJson?: string;
    status?: LanSyncStatus;
  }) => void,
): () => void {
  if (isAndroidNative()) {
    let handle: { remove: () => Promise<void> } | null = null;
    void CapacitorLanSync.addListener('syncEvent', cb).then((h) => {
      handle = h;
    });
    return () => {
      void handle?.remove();
    };
  }
  const elec = getElectronLanSync();
  if (elec) {
    return elec.onSyncEvent(cb);
  }
  return () => {};
}

export function formatRelativeSyncTime(iso?: string): string {
  if (!iso) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}
