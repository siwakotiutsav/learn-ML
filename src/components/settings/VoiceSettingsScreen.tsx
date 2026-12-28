import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  FolderUp,
  Gauge,
  HardDrive,
  Headphones,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import type { CurriculumStage } from '../../types/lesson';
import { loadLessonById } from '../../lib/curriculum';
import {
  clearVoiceAudioCache,
  deleteVoiceModel,
  downloadVoiceModel,
  formatBytes,
  getActiveVoiceLabel,
  getLastVoiceBenchmark,
  importLocalVoiceModel,
  playVoiceSamplePreview,
  precacheChapterSentences,
  refreshVoiceStatus,
  setActiveVoiceModel,
  splitIntoSentences,
  VOICE_CATALOG,
  type VoiceBenchmarkSnapshot,
  type VoiceCatalogEntry,
  type VoiceDownloadProgress,
  type VoiceEngineType,
  type VoicePrecacheProgress,
  type VoiceRuntimeStatus,
} from '../../lib/voiceManager';
import type { AdaptiveStore } from '../../lib/adaptiveEngine';

interface VoiceSettingsScreenProps {
  adaptiveStore: AdaptiveStore;
  totalLessons: number;
  currentChapter: CurriculumStage | null;
  onResetAdaptiveProgress: () => void;
}

export function VoiceSettingsScreen({
  adaptiveStore,
  totalLessons,
  currentChapter,
  onResetAdaptiveProgress,
}: VoiceSettingsScreenProps) {
  const [status, setStatus] = useState<VoiceRuntimeStatus | null>(null);
  const [benchmark, setBenchmark] = useState<VoiceBenchmarkSnapshot | null>(() =>
    getLastVoiceBenchmark(),
  );
  const [progressById, setProgressById] = useState<Record<string, VoiceDownloadProgress>>({});
  const [precacheProg, setPrecacheProg] = useState<VoicePrecacheProgress | null>(null);
  const [precaching, setPrecaching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  // Local model import state
  const [importName, setImportName] = useState('Custom Offline Voice');
  const [importEngine, setImportEngine] = useState<VoiceEngineType>('vits');
  const [onnxFile, setOnnxFile] = useState<File | null>(null);
  const [tokensFile, setTokensFile] = useState<File | null>(null);
  const [voicesFile, setVoicesFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    void refreshVoiceStatus().then(setStatus);
  }, []);

  const installedMap = new Map(
    (status?.installedModels ?? []).map((m) => [m.id, m]),
  );
  const activeBadge = getActiveVoiceLabel(status);
  const customModels = (status?.installedModels ?? []).filter(
    (m) => !VOICE_CATALOG.some((c) => c.id === m.id),
  );

  const trackedConcepts = Object.keys(adaptiveStore.concepts).length;
  const flaggedPrereqs = Object.values(adaptiveStore.concepts).filter(
    (c) => Boolean(c.flaggedByDependent),
  ).length;

  const handleDownload = async (entry: VoiceCatalogEntry) => {
    setNotice(null);
    setBusyId(entry.id);
    try {
      const next = await downloadVoiceModel(entry, (prog) => {
        setProgressById((prev) => ({ ...prev, [entry.id]: prog }));
      });
      setStatus(next);
      setNotice({
        tone: 'ok',
        text: `${entry.name} installed offline, warmed in memory, and ready for Airplane Mode playback.`,
      });
    } catch (err: unknown) {
      setNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Unable to download voice model.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleActivate = async (modelId: string | null) => {
    setNotice(null);
    setBusyId(modelId ?? 'fallback');
    try {
      const next = await setActiveVoiceModel(modelId);
      setStatus(next);
      setNotice({
        tone: 'ok',
        text: modelId
          ? 'Active narration voice updated and warming up in memory.'
          : 'Switched to system Fallback TTS.',
      });
    } catch (err: unknown) {
      setNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Failed to switch voice.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (modelId: string, label: string) => {
    setNotice(null);
    setBusyId(modelId);
    try {
      const next = await deleteVoiceModel(modelId);
      setStatus(next);
      setNotice({ tone: 'ok', text: `Removed ${label} from local storage.` });
    } catch (err: unknown) {
      setNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Failed to delete model.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handlePreview = async (modelId: string | undefined, sampleText: string, speakerId = 0) => {
    const key = modelId ?? 'fallback';
    setPreviewingId(key);
    setNotice(null);
    try {
      const res = await playVoiceSamplePreview({
        modelId,
        sampleText,
        speakerId,
      });
      setBenchmark(getLastVoiceBenchmark());
      const perfNote =
        res.synthesisMs && res.synthesisMs > 0
          ? ` (${res.cached ? 'instant cache hit' : `${res.synthesisMs}ms`}${res.realTimeFactor ? ` · ${res.realTimeFactor}x RTF` : ''})`
          : '';
      setNotice({ tone: 'ok', text: `Played sample via ${res.engineUsed}${perfNote}.` });
    } finally {
      setPreviewingId(null);
    }
  };

  const handlePrecacheChapter = async () => {
    if (!currentChapter) return;
    setPrecaching(true);
    setNotice(null);
    setPrecacheProg({ completed: 0, total: 1, percent: 0 });
    try {
      // Load the first 8 lessons of the active chapter so pre-caching completes quickly on mobile
      const batchLessons = currentChapter.lessons.slice(0, 8);
      const items: { lessonId: string; text: string }[] = [];
      for (const summary of batchLessons) {
        const lesson = await loadLessonById(summary.id);
        for (const cue of lesson.captions) {
          for (const sentence of splitIntoSentences(cue.text)) {
            items.push({ lessonId: lesson.id, text: sentence });
          }
        }
      }
      const res = await precacheChapterSentences(items, setPrecacheProg);
      setStatus(await refreshVoiceStatus());
      setNotice({
        tone: 'ok',
        text: `Pre-cached ${res.total} narration sentences for ${currentChapter.title} (${res.synthesizedNow} newly synthesized, ${res.alreadyCached} already cached).`,
      });
    } catch (err: unknown) {
      setNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Pre-caching failed.',
      });
    } finally {
      setPrecaching(false);
    }
  };

  const handleClearCache = async () => {
    const next = await clearVoiceAudioCache();
    setStatus(next);
    setNotice({ tone: 'ok', text: 'Cleared cached lesson WAV segments.' });
  };

  const handleLocalImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onnxFile || !tokensFile) {
      setNotice({ tone: 'warn', text: 'Select both a .onnx model file and a tokens.txt file.' });
      return;
    }
    setImporting(true);
    setNotice(null);
    try {
      const next = await importLocalVoiceModel({
        displayName: importName.trim() || 'Custom Voice',
        engineType: importEngine,
        modelFile: onnxFile,
        tokensFile,
        voicesFile,
      });
      setStatus(next);
      setOnnxFile(null);
      setTokensFile(null);
      setVoicesFile(null);
      setNotice({
        tone: 'ok',
        text: `Imported "${importName.trim()}" locally and warmed it as the active voice.`,
      });
    } catch (err: unknown) {
      setNotice({
        tone: 'warn',
        text: err instanceof Error ? err.message : 'Local model import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-28 lg:pb-12">
      {/* Header */}
      <section className="studio-card rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--fg-muted)' }}
            >
              Settings · Voice &amp; Offline Models
            </div>
            <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
              Fast On-Device Sherpa-ONNX Voice Studio
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm" style={{ color: 'var(--fg-muted)' }}>
              Models stay warm in a singleton session across lessons. Narration splits into short sentences that pre-buffer in the background and cache locally by lesson &amp; voice for instant Airplane Mode replays.
            </p>
          </div>

          <div
            className="flex items-center gap-3 rounded-xl border px-4 py-3"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
          >
            <Headphones
              className="h-5 w-5 shrink-0"
              style={{ color: activeBadge.isNeural ? 'var(--ok)' : 'var(--fg-muted)' }}
            />
            <div>
              <div className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
                Active Voice Engine
              </div>
              <div className="text-sm font-semibold">{activeBadge.label}</div>
              <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                {status?.platform === 'android'
                  ? status.modelWarmed
                    ? `Warm singleton in RAM (${status.warmLoadMs ?? 0}ms load)`
                    : 'Native Android ARM64/ARMv7 ONNX'
                  : status?.platform === 'desktop'
                    ? 'Desktop Local Sherpa-ONNX Runtime'
                    : 'Web Studio (Native ONNX inside Android/Desktop)'}
              </div>
            </div>
          </div>
        </div>

        {/* Live Synthesis Benchmark & Storage Bar */}
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex flex-wrap items-center gap-4" style={{ color: 'var(--fg-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="h-3.5 w-3.5" />
              Models: <strong style={{ color: 'var(--fg)' }}>{formatBytes(status?.modelsBytes ?? 0)}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5" />
              WAV Cache: <strong style={{ color: 'var(--fg)' }}>{formatBytes(status?.cacheBytes ?? 0)}</strong>
              {typeof status?.cachedSegments === 'number' && status.cachedSegments > 0 && (
                <span>({status.cachedSegments} clips)</span>
              )}
            </span>
            {benchmark && (
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--ok)' }}>
                <Gauge className="h-3.5 w-3.5" />
                Last synthesis: {benchmark.cached ? '0ms (cached)' : `${benchmark.synthesisMs}ms`}
                {benchmark.realTimeFactor > 0 ? ` · ${benchmark.realTimeFactor}x RTF` : ''}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleActivate(null)}
              disabled={!status?.activeModelId}
              className="studio-btn-secondary min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-medium disabled:opacity-40"
            >
              Use Fallback TTS
            </button>
            <button
              type="button"
              onClick={handleClearCache}
              disabled={!status?.cacheBytes}
              className="studio-btn-secondary min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-medium disabled:opacity-40"
            >
              Clear WAV Cache
            </button>
          </div>
        </div>

        {/* Pre-Cache Current Chapter Offline Action */}
        {currentChapter && (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
          >
            <div>
              <div className="text-xs font-semibold">
                Pre-cache current chapter offline ({currentChapter.title})
              </div>
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                Pre-synthesizes sentence audio into local WAV cache so lessons start with 0ms wait in Airplane Mode.
              </p>
              {precaching && precacheProg && (
                <div className="mt-2 max-w-sm space-y-1">
                  <div className="flex justify-between font-mono text-[10.5px]" style={{ color: 'var(--fg-muted)' }}>
                    <span>Caching {precacheProg.completed}/{precacheProg.total} sentences...</span>
                    <span>{precacheProg.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--ring-track)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{ width: `${Math.max(4, precacheProg.percent)}%`, backgroundColor: 'var(--ok)' }}
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={precaching}
              onClick={handlePrecacheChapter}
              className="studio-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {precaching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
              {precaching ? 'Pre-caching...' : 'Pre-cache current chapter offline'}
            </button>
          </div>
        )}
      </section>

      {notice && (
        <div
          className="rounded-xl border px-4 py-3 text-xs font-medium"
          style={{
            borderColor: notice.tone === 'ok' ? 'var(--ok)' : 'var(--warn)',
            backgroundColor: notice.tone === 'ok' ? 'var(--ok-soft)' : 'var(--warn-soft)',
            color: 'var(--fg)',
          }}
        >
          {notice.text}
        </div>
      )}

      {/* Official Sherpa-ONNX Voice Catalog — Fast / Lightweight vs High Quality */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Choose Voice Tier (Fast INT8 vs High Quality)</h2>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
            Pick Fast / Lightweight Piper INT8 for instant synthesis on phones, or High Quality Kokoro-82M for studio prosody.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {VOICE_CATALOG.map((entry) => {
            const installed = installedMap.get(entry.id);
            const isActive = status?.activeModelId === entry.id;
            const prog = progressById[entry.id];
            const isBusy = busyId === entry.id;
            const isPreviewing = previewingId === entry.id;

            return (
              <article
                key={entry.id}
                className="studio-card flex flex-col justify-between rounded-2xl p-5"
                style={{
                  borderColor: isActive ? 'var(--fg)' : 'var(--border)',
                }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
                          style={{
                            borderColor: entry.tier === 'fast' ? 'var(--accent-blue)' : 'var(--border-strong)',
                            backgroundColor: entry.tier === 'fast' ? 'var(--accent-blue-soft)' : 'transparent',
                            color: entry.tier === 'fast' ? 'var(--accent-blue)' : 'var(--fg)',
                          }}
                        >
                          {entry.tier === 'fast' ? <Zap className="h-2.5 w-2.5" /> : <Sparkles className="h-2.5 w-2.5" />}
                          {entry.tierLabel}
                        </span>
                        {installed && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              borderColor: 'var(--ok)',
                              backgroundColor: 'var(--ok-soft)',
                              color: 'var(--ok)',
                            }}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Installed
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-semibold">{entry.name}</h3>
                    </div>
                    <span className="shrink-0 font-mono text-xs" style={{ color: 'var(--fg-muted)' }}>
                      {installed ? formatBytes(installed.sizeBytes) : entry.sizeLabel}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                    <Gauge className="h-3 w-3 shrink-0" />
                    {entry.speedBenchmark}
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                    {entry.description}
                  </p>

                  {isBusy && prog && prog.phase !== 'ready' && (
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                        <span>
                          {prog.phase === 'extracting' ? 'Extracting archive...' : 'Downloading model...'}
                        </span>
                        <span className="font-mono">{prog.percent}%</span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--ring-track)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{ width: `${Math.max(5, prog.percent)}%`, backgroundColor: 'var(--fg)' }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3.5" style={{ borderColor: 'var(--border)' }}>
                  {!installed ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownload(entry)}
                      className="studio-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {isBusy ? 'Installing...' : `Download (${entry.sizeLabel})`}
                    </button>
                  ) : isActive ? (
                    <span
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
                      style={{
                        borderColor: 'var(--ok)',
                        backgroundColor: 'var(--ok-soft)',
                        color: 'var(--ok)',
                      }}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Active Voice
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleActivate(entry.id)}
                      className="studio-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      Set Active
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isPreviewing}
                    onClick={() =>
                      handlePreview(
                        installed ? entry.id : undefined,
                        entry.sampleText,
                        entry.speakerId,
                      )
                    }
                    className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium"
                    title="Play sample narration"
                  >
                    {isPreviewing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Sample
                  </button>

                  {installed && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(entry.id, entry.name)}
                      className="studio-btn-secondary inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl"
                      aria-label={`Delete ${entry.name}`}
                      title="Delete voice model"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Locally Imported Custom Models */}
      {customModels.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-lg font-semibold">Locally Imported Models</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {customModels.map((m) => {
              const isActive = status?.activeModelId === m.id;
              return (
                <div
                  key={m.id}
                  className="studio-card flex items-center justify-between gap-3 rounded-xl p-4"
                >
                  <div>
                    <div className="text-sm font-semibold">{m.displayName}</div>
                    <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                      {m.engineType.toUpperCase()} · {formatBytes(m.sizeBytes)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isActive ? (
                      <span className="text-xs font-semibold" style={{ color: 'var(--ok)' }}>
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleActivate(m.id)}
                        className="studio-btn-primary min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        Activate
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(m.id, m.displayName)}
                      className="studio-btn-secondary flex h-[40px] w-[40px] items-center justify-center rounded-xl"
                      aria-label={`Delete ${m.displayName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Local Model Import Form */}
      <section className="studio-card rounded-2xl p-6">
        <div className="flex items-start gap-3">
          <FolderUp className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--fg-muted)' }} />
          <div className="flex-1">
            <h2 className="text-base font-semibold">Import Local Sherpa-ONNX Model Files</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--fg-muted)' }}>
              Drop in your own <code>.onnx</code>, <code>tokens.txt</code>, and optional <code>voices.bin</code> for 100% offline installation.
            </p>

            <form onSubmit={handleLocalImport} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--fg-muted)' }}>Voice Name</span>
                <input
                  type="text"
                  value={importName}
                  onChange={(e) => setImportName(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--canvas-bg)',
                    color: 'var(--fg)',
                  }}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--fg-muted)' }}>Architecture</span>
                <select
                  value={importEngine}
                  onChange={(e) => setImportEngine(e.target.value as VoiceEngineType)}
                  className="min-h-[42px] w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--canvas-bg)',
                    color: 'var(--fg)',
                  }}
                >
                  <option value="vits">Piper / VITS — Fast INT8 (model.onnx + tokens.txt)</option>
                  <option value="kokoro">Kokoro — High Quality (model.onnx + tokens.txt + voices.bin)</option>
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--fg-muted)' }}>ONNX Model (.onnx) *</span>
                <input
                  type="file"
                  accept=".onnx"
                  onChange={(e) => setOnnxFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                />
              </label>

              <label className="space-y-1 text-xs">
                <span style={{ color: 'var(--fg-muted)' }}>Tokens File (tokens.txt) *</span>
                <input
                  type="file"
                  accept=".txt"
                  onChange={(e) => setTokensFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                />
              </label>

              <label className="space-y-1 text-xs sm:col-span-2">
                <span style={{ color: 'var(--fg-muted)' }}>Voices File (voices.bin — required for Kokoro)</span>
                <input
                  type="file"
                  accept=".bin"
                  onChange={(e) => setVoicesFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-xl border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                />
              </label>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={importing || !onnxFile || !tokensFile}
                  className="studio-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
                >
                  {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FolderUp className="h-3.5 w-3.5" />}
                  {importing ? 'Importing Locally...' : 'Install Local Voice Model'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Local Adaptive Engine State Summary */}
      <section className="studio-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <h2 className="text-base font-semibold">Local Adaptive Memory</h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--fg-muted)' }}>
            Tracking {trackedConcepts} of {totalLessons} concepts locally · {flaggedPrereqs} recommended refreshers active · 100% private on this device.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="studio-btn-secondary min-h-[42px] rounded-xl px-4 py-2 text-xs font-medium"
          >
            Reset Local Progress
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetAdaptiveProgress();
                setConfirmReset(false);
                setNotice({ tone: 'ok', text: 'Local adaptive mastery history cleared.' });
              }}
              className="min-h-[42px] rounded-xl border px-4 py-2 text-xs font-semibold"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="studio-btn-secondary min-h-[42px] rounded-xl px-4 py-2 text-xs"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
