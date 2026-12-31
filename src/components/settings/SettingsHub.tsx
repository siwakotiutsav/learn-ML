import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Download,
  FolderSync,
  Headphones,
  Info,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import type { CurriculumStage } from '../../types/lesson';
import type { AdaptiveStore } from '../../lib/adaptiveEngine';
import {
  COMPANION_CATALOG,
  type CompanionDisplayMode,
  type CompanionMood,
  type CompanionSettings,
} from '../../lib/companionStore';
import {
  formatRelativeSyncTime,
  getLanSyncStatus,
  linkAndSyncCloudFolder,
  mergeProgressPayloads,
  pairLanPeer,
  parseProgressJson,
  supportsCloudFolderPicker,
  syncLinkedCloudFolder,
  syncWithLanPeer,
  triggerDownloadProgressFile,
  unpairLanPeer,
  type LanSyncStatus,
  type MlProgressPayload,
  type SyncPreferences,
} from '../../lib/syncEngine';
import {
  APP_NAME,
  APP_VERSION,
  LIVE_WEB_URL,
  RELEASES_URL,
  SYNC_SERVICE_TYPE,
} from '../../lib/appVersion';
import { CompanionFigure } from '../companions/CompanionFigure';
import { VoiceSettingsScreen } from './VoiceSettingsScreen';

export type SettingsTab = 'voice' | 'sync' | 'companions' | 'about';

interface SettingsHubProps {
  initialTab?: SettingsTab;
  adaptiveStore: AdaptiveStore;
  totalLessons: number;
  currentChapter: CurriculumStage | null;
  companionSettings: CompanionSettings;
  onUpdateCompanionSettings: (next: CompanionSettings) => void;
  syncPrefs: SyncPreferences;
  onUpdateSyncPrefs: (next: SyncPreferences) => void;
  localPayload: MlProgressPayload;
  onApplyMergedPayload: (merged: MlProgressPayload, sourceLabel: string) => void;
  onResetAdaptiveProgress: () => void;
}

/** Crisp deterministic visual QR-style pairing matrix (pure SVG, zero dependencies) */
function PairingCodeBadge({ payload }: { payload: string }) {
  const size = 11;
  const cells: boolean[] = [];
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const finder =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (finder) {
        cells.push(true);
      } else {
        seed = Math.imul(seed ^ (r * 31 + c * 17), 1664525) + 1013904223;
        cells.push((seed >>> 28) % 2 === 0);
      }
    }
  }
  return (
    <svg viewBox="0 0 110 110" className="h-24 w-24 rounded-lg border p-1.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}>
      {cells.map((on, idx) =>
        on ? (
          <rect
            key={idx}
            x={(idx % size) * 10}
            y={Math.floor(idx / size) * 10}
            width="9"
            height="9"
            rx="1.5"
            fill="var(--fg)"
          />
        ) : null,
      )}
    </svg>
  );
}

export function SettingsHub({
  initialTab = 'voice',
  adaptiveStore,
  totalLessons,
  currentChapter,
  companionSettings,
  onUpdateCompanionSettings,
  syncPrefs,
  onUpdateSyncPrefs,
  localPayload,
  onApplyMergedPayload,
  onResetAdaptiveProgress,
}: SettingsHubProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [lanStatus, setLanStatus] = useState<LanSyncStatus | null>(null);
  const [syncNotice, setSyncNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});
  const [manualHost, setManualHost] = useState('');
  const [manualPort, setManualPort] = useState('');
  const [manualPin, setManualPin] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [previewMood, setPreviewMood] = useState<CompanionMood>('exploring');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (tab !== 'sync') return;
    void getLanSyncStatus(localPayload).then(setLanStatus);
  }, [tab, localPayload]);

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    setSyncNotice(null);
    try {
      const text = await file.text();
      const remote = parseProgressJson(text);
      const { merged, changedLessons, mergedCardsCount } = mergeProgressPayloads(
        localPayload,
        remote,
      );
      onApplyMergedPayload(merged, file.name);
      setSyncNotice({
        tone: 'ok',
        text: `Merged ${file.name} conflict-free (${changedLessons} lessons updated, ${mergedCardsCount} SM-2 cards preserved with highest mastery).`,
      });
    } catch (err: unknown) {
      setSyncNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Unable to parse ml-progress.json.',
      });
    }
  };

  const handleLinkCloudFolder = async () => {
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const res = await linkAndSyncCloudFolder(localPayload);
      onApplyMergedPayload(res.merged, res.folderName);
      onUpdateSyncPrefs({
        ...syncPrefs,
        cloudFolderName: res.folderName,
        lastCloudSyncedAt: new Date().toISOString(),
      });
      setSyncNotice({
        tone: 'ok',
        text: `Linked "${res.folderName}" for automatic ml-progress.json sync (${res.changedLessons} lessons merged).`,
      });
    } catch (err: unknown) {
      setSyncNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Cloud folder link cancelled.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSyncCloudNow = async () => {
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const res = await syncLinkedCloudFolder(localPayload);
      if (!res) {
        setSyncNotice({
          tone: 'warn',
          text: 'Select your Google Drive or OneDrive folder first using "Link Cloud Folder".',
        });
      } else {
        onApplyMergedPayload(res.merged, syncPrefs.cloudFolderName || 'Cloud Folder');
        setSyncNotice({
          tone: 'ok',
          text: `Synced ml-progress.json with cloud folder (${res.changedLessons} updates merged).`,
        });
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePairDiscovered = async (host: string, port: number, deviceId: string, deviceName: string, pin: string) => {
    if (!pin.trim()) {
      setSyncNotice({ tone: 'warn', text: 'Enter the 4-digit PIN shown on the other device.' });
      return;
    }
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const res = await pairLanPeer({ host, port, pin: pin.trim(), deviceId, deviceName });
      if (res.remoteJson) {
        const { merged } = mergeProgressPayloads(localPayload, parseProgressJson(res.remoteJson));
        onApplyMergedPayload(merged, res.peerName);
      }
      setLanStatus(await getLanSyncStatus(localPayload));
      setSyncNotice({
        tone: 'ok',
        text: `Trusted pairing established with ${res.peerName} — progress synced automatically!`,
      });
    } catch (err: unknown) {
      setSyncNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Pairing failed.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSyncPeerNow = async (host: string, port: number, deviceId: string) => {
    setSyncBusy(true);
    setSyncNotice(null);
    try {
      const res = await syncWithLanPeer({ host, port, deviceId, payload: localPayload });
      if (res.remoteJson) {
        const { merged } = mergeProgressPayloads(localPayload, parseProgressJson(res.remoteJson));
        onApplyMergedPayload(merged, res.peerName);
      }
      setLanStatus(await getLanSyncStatus(localPayload));
      setSyncNotice({ tone: 'ok', text: `Synced with ${res.peerName} · Just now.` });
    } catch (err: unknown) {
      setSyncNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Wi-Fi sync failed.',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: typeof Headphones }[] = [
    { id: 'voice', label: 'Voice & Models', icon: Headphones },
    { id: 'sync', label: 'Sync & Backup', icon: Wifi },
    { id: 'companions', label: 'Companions', icon: Sparkles },
    { id: 'about', label: `About v${APP_VERSION}`, icon: Info },
  ];

  const qrString = `mlutsav-sync://${lanStatus?.localIp ?? 'local'}:${lanStatus?.port ?? 0}?pin=${lanStatus?.pairingPin ?? '0000'}`;

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-28 lg:pb-12">
      {/* Top Settings Tab Switcher */}
      <nav aria-label="Settings Sections" className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                color: active ? 'var(--accent-fg)' : 'var(--fg-muted)',
              }}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {tab === 'voice' && (
        <VoiceSettingsScreen
          adaptiveStore={adaptiveStore}
          totalLessons={totalLessons}
          currentChapter={currentChapter}
          onResetAdaptiveProgress={onResetAdaptiveProgress}
        />
      )}

      {tab === 'sync' && (
        <div className="space-y-5">
          {/* Sync Status Header */}
          <section className="studio-card rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
                  Settings · Sync &amp; Backup
                </div>
                <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
                  Automatic Cross-Device Progress Sync
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm" style={{ color: 'var(--fg-muted)' }}>
                  Powered by a single human-readable <code>ml-progress.json</code> file using conflict-free last-write-wins + highest-mastery preservation—zero accounts or cloud logins required.
                </p>
              </div>

              <div
                className="flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--ok)' }} />
                <div>
                  <div className="font-semibold">
                    {syncPrefs.lastSyncedPeerName
                      ? `Synced with ${syncPrefs.lastSyncedPeerName}`
                      : 'Local-First Ready'}
                  </div>
                  <div style={{ color: 'var(--fg-muted)' }}>
                    {syncPrefs.lastSyncedAt
                      ? formatRelativeSyncTime(syncPrefs.lastSyncedAt)
                      : 'No external sync yet'}
                  </div>
                </div>
              </div>
            </div>

            {/* Device Name + Auto-Sync on Home Wi-Fi Toggle */}
            <div
              className="mt-5 grid gap-4 border-t pt-4 sm:grid-cols-2"
              style={{ borderColor: 'var(--border)' }}
            >
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--fg-muted)' }}>This Device Name (advertised on Home Wi-Fi)</span>
                <input
                  type="text"
                  value={syncPrefs.deviceName}
                  onChange={(e) =>
                    onUpdateSyncPrefs({ ...syncPrefs, deviceName: e.target.value })
                  }
                  className="min-h-[42px] w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--canvas-bg)',
                    color: 'var(--fg)',
                  }}
                />
              </label>

              <div className="flex items-center justify-between rounded-xl border px-4 py-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
                <div>
                  <div className="text-xs font-semibold">Auto-Sync on Home Wi-Fi</div>
                  <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                    Zero-config mDNS / NSD ({SYNC_SERVICE_TYPE}.local)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={syncPrefs.autoSyncWifi}
                  onClick={() =>
                    onUpdateSyncPrefs({ ...syncPrefs, autoSyncWifi: !syncPrefs.autoSyncWifi })
                  }
                  className="relative h-7 w-12 rounded-full border transition"
                  style={{
                    borderColor: syncPrefs.autoSyncWifi ? 'var(--ok)' : 'var(--border-strong)',
                    backgroundColor: syncPrefs.autoSyncWifi ? 'var(--ok)' : 'var(--surface-subtle)',
                  }}
                >
                  <span
                    className="block h-5 w-5 rounded-full transition-transform"
                    style={{
                      backgroundColor: '#ffffff',
                      transform: syncPrefs.autoSyncWifi ? 'translateX(22px)' : 'translateX(3px)',
                    }}
                  />
                </button>
              </div>
            </div>
          </section>

          {syncNotice && (
            <div
              className="rounded-xl border px-4 py-3 text-xs font-medium"
              style={{
                borderColor: syncNotice.tone === 'ok' ? 'var(--ok)' : 'var(--warn)',
                backgroundColor: syncNotice.tone === 'ok' ? 'var(--ok-soft)' : 'var(--warn-soft)',
              }}
            >
              {syncNotice.text}
            </div>
          )}

          {/* Home Wi-Fi Zero-Config LAN Pairing & Discovery */}
          <section className="studio-card space-y-4 rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Wifi className="h-4 w-4" />
                  Same-Wi-Fi LAN Sync (Desktop ↔ Android Phone/Tablet)
                </div>
                <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  {lanStatus?.supported
                    ? `Advertising ${SYNC_SERVICE_TYPE}.local on ${lanStatus.localIp ?? 'LAN'}:${lanStatus.port}. Pair once with the 4-digit PIN and your devices auto-merge whenever on the same Wi-Fi.`
                    : 'Web browsers restrict raw mDNS/local HTTP servers. Use Cloud Folder Sync or Export/Import below on web, or open the native Desktop / Android app for zero-config Wi-Fi sync.'}
                </p>
              </div>

              {lanStatus?.supported && (
                <div className="flex items-center gap-3 rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
                  <PairingCodeBadge payload={qrString} />
                  <div>
                    <div className="text-[10.5px] font-semibold uppercase" style={{ color: 'var(--fg-faint)' }}>
                      4-Digit Pairing PIN
                    </div>
                    <div className="mt-0.5 font-mono text-2xl font-bold tracking-widest">
                      {lanStatus.pairingPin}
                    </div>
                    <div className="mt-1 font-mono text-[10.5px]" style={{ color: 'var(--fg-muted)' }}>
                      {lanStatus.localIp}:{lanStatus.port}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Discovered Peers on Wi-Fi */}
            {lanStatus?.supported && (
              <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                <div className="text-xs font-semibold">
                  Discovered Nearby Devices ({lanStatus.discoveredPeers.length})
                </div>

                {lanStatus.discoveredPeers.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                    Listening for nearby Machine Learning by Utsav devices on your Wi-Fi... Open the app on your Android phone/tablet or Desktop PC on the same network.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {lanStatus.discoveredPeers.map((peer) => (
                      <div
                        key={peer.deviceId}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs font-semibold">
                            <span>{peer.deviceName}</span>
                            {peer.paired && (
                              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px]" style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}>
                                <ShieldCheck className="h-3 w-3" />
                                Paired
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                            {peer.host}:{peer.port} · {peer.platform}
                          </div>
                        </div>

                        {peer.paired ? (
                          <button
                            type="button"
                            disabled={syncBusy}
                            onClick={() => handleSyncPeerNow(peer.host, peer.port, peer.deviceId)}
                            className="studio-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Sync Now
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              maxLength={4}
                              placeholder="4-digit PIN"
                              value={pinInputs[peer.deviceId] ?? ''}
                              onChange={(e) =>
                                setPinInputs((prev) => ({ ...prev, [peer.deviceId]: e.target.value }))
                              }
                              className="min-h-[40px] w-24 rounded-xl border px-2.5 text-center font-mono text-xs outline-none"
                              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', color: 'var(--fg)' }}
                            />
                            <button
                              type="button"
                              disabled={syncBusy}
                              onClick={() =>
                                handlePairDiscovered(
                                  peer.host,
                                  peer.port,
                                  peer.deviceId,
                                  peer.deviceName,
                                  pinInputs[peer.deviceId] ?? '',
                                )
                              }
                              className="studio-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Pair
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Manual LAN IP Fallback */}
                <details className="rounded-xl border p-3 text-xs" style={{ borderColor: 'var(--border)' }}>
                  <summary className="cursor-pointer font-medium" style={{ color: 'var(--fg-muted)' }}>
                    Pair manually by local Wi-Fi IP &amp; PIN
                  </summary>
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <input
                      type="text"
                      placeholder="IP (e.g. 192.168.1.24)"
                      value={manualHost}
                      onChange={(e) => setManualHost(e.target.value)}
                      className="min-h-[40px] rounded-xl border px-3 font-mono text-xs outline-none"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)', color: 'var(--fg)' }}
                    />
                    <input
                      type="text"
                      placeholder="Port"
                      value={manualPort}
                      onChange={(e) => setManualPort(e.target.value)}
                      className="min-h-[40px] rounded-xl border px-3 font-mono text-xs outline-none"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)', color: 'var(--fg)' }}
                    />
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="4-digit PIN"
                      value={manualPin}
                      onChange={(e) => setManualPin(e.target.value)}
                      className="min-h-[40px] rounded-xl border px-3 font-mono text-xs outline-none"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)', color: 'var(--fg)' }}
                    />
                    <button
                      type="button"
                      disabled={syncBusy || !manualHost || !manualPort || !manualPin}
                      onClick={() =>
                        handlePairDiscovered(
                          manualHost.trim(),
                          Number(manualPort),
                          `manual-${manualHost.trim()}`,
                          manualHost.trim(),
                          manualPin.trim(),
                        )
                      }
                      className="studio-btn-primary min-h-[40px] rounded-xl px-3 text-xs font-semibold disabled:opacity-45"
                    >
                      Pair &amp; Sync
                    </button>
                  </div>
                </details>

                {/* Trusted Paired Devices */}
                {lanStatus.trustedPeers.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="text-xs font-semibold">Trusted Paired Devices</div>
                    {lanStatus.trustedPeers.map((tp) => (
                      <div
                        key={tp.deviceId}
                        className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                      >
                        <div>
                          <div className="font-semibold">{tp.deviceName}</div>
                          <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                            Last synced: {formatRelativeSyncTime(tp.lastSyncedAt)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await unpairLanPeer(tp.deviceId);
                            setLanStatus(await getLanSyncStatus(localPayload));
                          }}
                          className="studio-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-lg"
                          aria-label={`Unpair ${tp.deviceName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Cloud Folder Sync (Google Drive / OneDrive) + Manual JSON Backup */}
          <div className="grid gap-4 md:grid-cols-2">
            <section className="studio-card flex flex-col justify-between space-y-4 rounded-2xl p-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Cloud className="h-4 w-4" />
                  Cloud Folder Sync (Google Drive / OneDrive)
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  Link a folder synced by Google Drive, OneDrive, or iCloud. We read and write <code>ml-progress.json</code> automatically with conflict-free merging—zero OAuth logins needed.
                </p>
                {syncPrefs.cloudFolderName && (
                  <div className="mt-2 text-xs font-medium" style={{ color: 'var(--ok)' }}>
                    Linked: {syncPrefs.cloudFolderName} · {formatRelativeSyncTime(syncPrefs.lastCloudSyncedAt)}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={syncBusy || !supportsCloudFolderPicker()}
                  onClick={handleLinkCloudFolder}
                  className="studio-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
                >
                  <FolderSync className="h-4 w-4" />
                  Link Cloud Folder
                </button>
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={handleSyncCloudNow}
                  className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync Now
                </button>
              </div>
            </section>

            <section className="studio-card flex flex-col justify-between space-y-4 rounded-2xl p-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <Download className="h-4 w-4" />
                  1-Tap JSON Backup (ml-progress.json)
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  Export your complete SM-2 adaptive state as a tiny portable JSON file, or import from another device—always merging without losing your highest mastery scores.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerDownloadProgressFile(localPayload);
                    setSyncNotice({ tone: 'ok', text: 'Exported ml-progress.json to your downloads.' });
                  }}
                  className="studio-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  <Download className="h-4 w-4" />
                  Export JSON
                </button>
                <label className="studio-btn-secondary inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold">
                  <Upload className="h-4 w-4" />
                  Import &amp; Merge
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => void handleImportFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'companions' && (
        <div className="space-y-5">
          <section className="studio-card rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
                  Settings · Companions
                </div>
                <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
                  Original Animated Learning Companions
                </h1>
                <p className="mt-1.5 max-w-2xl text-sm" style={{ color: 'var(--fg-muted)' }}>
                  Choose an original monochrome-adaptive companion that reacts subtly to your sandboxes, streaks, mistakes, and forgetting curve—or switch to minimal badge or pure text mode.
                </p>
              </div>

              {/* Display Mode Selector */}
              <div
                className="inline-flex rounded-xl border p-1"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
              >
                {(
                  [
                    { id: 'full', label: 'Full Body' },
                    { id: 'badge', label: 'Face Only' },
                    { id: 'off', label: 'Off' },
                  ] as { id: CompanionDisplayMode; label: string }[]
                ).map((mode) => {
                  const active = companionSettings.displayMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        onUpdateCompanionSettings({
                          ...companionSettings,
                          displayMode: mode.id,
                        })
                      }
                      className="min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-fg)' : 'var(--fg-muted)',
                      }}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Mood Preview Strip */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4 text-xs" style={{ borderColor: 'var(--border)' }}>
              <span style={{ color: 'var(--fg-muted)' }}>Preview animation mood:</span>
              {(['idle', 'exploring', 'celebrating', 'empathetic', 'warning', 'diverging'] as CompanionMood[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPreviewMood(m)}
                  className="min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-medium capitalize"
                  style={{
                    borderColor: previewMood === m ? 'var(--fg)' : 'var(--border)',
                    backgroundColor: previewMood === m ? 'var(--surface-subtle)' : 'transparent',
                    color: previewMood === m ? 'var(--fg)' : 'var(--fg-muted)',
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            {COMPANION_CATALOG.map((item) => {
              const selected = companionSettings.activeCompanion === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onUpdateCompanionSettings({
                      activeCompanion: item.id,
                      displayMode:
                        companionSettings.displayMode === 'off'
                          ? 'full'
                          : companionSettings.displayMode,
                    })
                  }
                  className="studio-card flex items-center gap-4 rounded-2xl p-5 text-left transition hover:border-[var(--border-strong)]"
                  style={{
                    borderColor: selected ? 'var(--fg)' : 'var(--border)',
                  }}
                >
                  <CompanionFigure
                    companion={item.id}
                    displayMode={companionSettings.displayMode === 'badge' ? 'badge' : 'full'}
                    mood={previewMood}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold">{item.name}</h3>
                        <div className="text-[11px] font-medium" style={{ color: 'var(--fg-muted)' }}>
                          {item.role}
                        </div>
                      </div>
                      {selected && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                          style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                        >
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                      {item.personality}
                    </p>
                    <div
                      className="mt-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold"
                      style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--canvas-bg)', color: 'var(--fg)' }}
                    >
                      <span>Power:</span>
                      <span style={{ color: 'var(--accent-blue)' }}>{item.powerName}</span>
                    </div>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--fg-faint)' }}>
                      {item.powerDescription}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'about' && (
        <section className="studio-card space-y-4 rounded-2xl p-6">
          <div>
            <div className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
              About
            </div>
            <h1 className="mt-1 text-2xl font-semibold">{APP_NAME}</h1>
            <p className="mt-1 font-mono text-sm" style={{ color: 'var(--fg-muted)' }}>
              Version v{APP_VERSION} · Offline-First Visual ML Studio
            </p>
          </div>

          <p className="max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
            Built for deep geometric and physical intuition across {totalLessons} ordered machine learning lessons—including the full Road to Transformers track, winding vertical Skill Tree, tappable Companion Powers, 3-beat visual story narration, on-device Sherpa-ONNX voices, Memory Decay Heatmap, Commute Audio Mode, Interactive Formula Sliders, Misconception Traps, optional Python labs, and zero-account Wi-Fi + Cloud Folder progress sync.
          </p>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <a
              href={LIVE_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-secondary inline-flex min-h-[42px] items-center rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Web Studio (siwakotiutsav.com.np/learn-ML/)
            </a>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-primary inline-flex min-h-[42px] items-center rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Native Installers &amp; Releases (v{APP_VERSION})
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
