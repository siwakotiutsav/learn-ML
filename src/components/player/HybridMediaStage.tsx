import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Film,
  Headphones,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { Lesson, MediaManifest, PlaybackSpeed } from '../../types/lesson';
import { assetUrl } from '../../lib/assetUrl';
import {
  HybridNarrationEngine,
  type NarrationStateSnapshot,
} from '../../lib/audioEngine';
import { getEverydayAnalogy } from '../companions/CompanionPowerOverlays';
import { MathFormula } from '../ui/MathFormula';
import { InteractiveVisual } from '../visuals/InteractiveVisual';
import { BeatStoryVisual } from './BeatStoryVisual';
import { WaveformVisualizer } from './WaveformVisualizer';

export interface SmartReplayRequest {
  startTime: number;
  endTime: number;
  label: string;
  nonce: number;
}

interface HybridMediaStageProps {
  lesson: Lesson;
  mediaManifest: MediaManifest;
  smartReplay?: SmartReplayRequest | null;
  simplerAnalogyActive?: boolean;
  onToggleSimplerAnalogy?: () => void;
  onClearSmartReplay?: () => void;
  onNarrationComplete?: () => void;
  onJumpToExplore?: () => void;
  onOpenVoiceSettings?: () => void;
}

const SPEEDS: PlaybackSpeed[] = [0.75, 1, 1.25, 1.5];

const TERM_GLOSSARY: Record<string, string> = {
  query: 'A vector asking "what context or clue do I need right now?"',
  key: 'A label vector advertising "here is what information I hold."',
  value: 'The actual meaning payload blended once a Query matches a Key.',
  softmax: 'Converts any list of raw scores into positive percentages that sum to 100%.',
  temperature: 'Controls sharpness: low values lock onto one winner; high values spread evenly.',
  'dot product': 'Multiply matching entries and add—big when two arrows point the same way.',
  gradient: 'The uphill slope direction; subtract it to walk downhill toward lower loss.',
  variance: 'How wildly a model bends when you swap in a slightly different dataset.',
  bias: 'Error caused by a model being too rigid or oversimplified to capture the pattern.',
  embedding: 'A numeric coordinate placing words with similar meanings close together.',
  token: 'A word or subword chunk turned into an integer ID before entering a model.',
  residual: 'A direct skip highway letting information and gradients bypass deep layers cleanly.',
  layernorm: 'Re-centers and scales each token vector so numbers never explode or vanish.',
  positional: 'Sine/cosine wave fingerprints stamped onto tokens so order stays visible.',
  bottleneck: 'Squeezing a whole sentence through one tiny fixed-size memory vector.',
  parallel: 'Processing every token simultaneously instead of waiting step by step.',
  scaling: 'Dividing raw scores by √d_k so variance stays near 1 before Softmax.',
  mask: 'Hiding future words with −∞ so a Decoder predicts honestly one token at a time.',
};

function lookupTermGloss(term: string, fallback: string): string {
  const lower = term.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim();
  for (const [k, v] of Object.entries(TERM_GLOSSARY)) {
    if (lower.includes(k) || k.includes(lower)) return v;
  }
  return fallback;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function trimToCrispSentences(text: string, maxSentences = 2): string {
  const parts = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
  if (!parts || parts.length <= maxSentences) return text;
  return parts.slice(0, maxSentences).join(' ').trim();
}

export function HybridMediaStage({
  lesson,
  mediaManifest,
  smartReplay,
  simplerAnalogyActive = false,
  onToggleSimplerAnalogy,
  onClearSmartReplay,
  onNarrationComplete,
  onJumpToExplore,
  onOpenVoiceSettings,
}: HybridMediaStageProps) {
  const engineRef = useRef<HybridNarrationEngine | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const hasPrebuiltVideo = Boolean(
    lesson.videoUrl && mediaManifest.videos.includes(lesson.id),
  );
  const hasLocalAudio = mediaManifest.audio.includes(lesson.id);
  const resolvedVideoUrl = lesson.videoUrl ? assetUrl(lesson.videoUrl) : undefined;
  const resolvedAudioUrl = assetUrl(lesson.audioUrl);

  const [surfaceMode, setSurfaceMode] = useState<'video' | 'interactive'>(
    hasPrebuiltVideo ? 'video' : 'interactive',
  );
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);

  const [snap, setSnap] = useState<NarrationStateSnapshot>({
    isPlaying: false,
    currentTime: 0,
    duration: lesson.durationSeconds,
    speed: 1,
    engineMode: hasLocalAudio ? 'sherpa-audio' : 'speech-synthesis',
    engineLabel: hasLocalAudio ? 'Sherpa-ONNX: Studio Audio' : 'Fallback TTS',
    isNeuralVoice: hasLocalAudio,
    isBuffering: false,
    activeCueIndex: 0,
    waveformLevels: Array.from({ length: 32 }, () => 0.14),
    loopEndTime: null,
  });

  useEffect(() => {
    setSurfaceMode(hasPrebuiltVideo ? 'video' : 'interactive');
    setSelectedTerm(null);
  }, [lesson.id, hasPrebuiltVideo]);

  useEffect(() => {
    const engine = new HybridNarrationEngine({
      lessonId: lesson.id,
      audioUrl: resolvedAudioUrl,
      hasLocalAudio,
      captions: lesson.captions,
      duration: lesson.durationSeconds,
      onUpdate: setSnap,
      onEnded: () => onNarrationComplete?.(),
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [lesson, resolvedAudioUrl, hasLocalAudio, onNarrationComplete]);

  useEffect(() => {
    if (!smartReplay || !engineRef.current) return;
    setSurfaceMode('interactive');
    engineRef.current.playSegment(smartReplay.startTime, smartReplay.endTime);
  }, [smartReplay]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = snap.speed;
    }
  }, [snap.speed]);

  const activeCue = lesson.captions[snap.activeCueIndex] ?? lesson.captions[0];
  const hookCue = lesson.captions[0];
  const definitionCue = lesson.captions[1] ?? lesson.captions[0];

  const keyTerms = useMemo(() => {
    const pool = [...(activeCue?.highlights ?? []), ...(definitionCue?.highlights ?? [])];
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const raw of pool) {
      const clean = raw.replace(/^[“”"']+|[“”"']+$/g, '').trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      unique.push(clean);
      if (unique.length >= 4) break;
    }
    return unique;
  }, [activeCue, definitionCue]);

  const everyday = useMemo(() => getEverydayAnalogy(lesson), [lesson]);

  const progressPct =
    snap.duration > 0 ? Math.min(100, (snap.currentTime / snap.duration) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Smart Replay Banner */}
      <AnimatePresence>
        {smartReplay && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
            style={{
              borderColor: 'var(--warn)',
              backgroundColor: 'var(--warn-soft)',
              color: 'var(--fg)',
            }}
          >
            <div className="flex items-center gap-2">
              <Headphones className="h-4 w-4 shrink-0" style={{ color: 'var(--warn)' }} />
              <span>
                <strong>Smart Replay:</strong> {smartReplay.label}
              </span>
            </div>
            {onClearSmartReplay && (
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.pause();
                  onClearSmartReplay();
                }}
                className="studio-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                Return to Quiz
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Adaptive Two-Pane Layout */}
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr] xl:items-start">
        {/* Left Pane: Hybrid Video / Live Synced Visual */}
        <div className="studio-card rounded-2xl p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-[11px] font-semibold tracking-wider uppercase"
                  style={{ color: simplerAnalogyActive ? 'var(--warn)' : 'var(--fg-muted)' }}
                >
                  {simplerAnalogyActive
                    ? `Bram's Simpler Analogy · ${everyday.headline}`
                    : `Physical Analogy · ${lesson.analogyTitle}`}
                </span>
                {onToggleSimplerAnalogy && (
                  <button
                    type="button"
                    onClick={onToggleSimplerAnalogy}
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition hover:opacity-85"
                    style={{
                      borderColor: simplerAnalogyActive ? 'var(--warn)' : 'var(--border)',
                      backgroundColor: simplerAnalogyActive ? 'var(--warn-soft)' : 'transparent',
                      color: simplerAnalogyActive ? 'var(--warn)' : 'var(--fg-muted)',
                    }}
                  >
                    <Lightbulb className="h-3 w-3" />
                    {simplerAnalogyActive ? 'Standard view' : 'Simpler analogy'}
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                {simplerAnalogyActive ? everyday.body : lesson.analogySummary}
              </p>
              {simplerAnalogyActive && (
                <p className="mt-1 text-[11px] font-semibold" style={{ color: 'var(--fg)' }}>
                  Plain takeaway: {everyday.takeaway}
                </p>
              )}
            </div>

            {hasPrebuiltVideo ? (
              <div
                className="inline-flex rounded-lg border p-0.5 text-xs"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
              >
                <button
                  type="button"
                  onClick={() => setSurfaceMode('video')}
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition"
                  style={{
                    backgroundColor: surfaceMode === 'video' ? 'var(--accent)' : 'transparent',
                    color: surfaceMode === 'video' ? 'var(--accent-fg)' : 'var(--fg-muted)',
                  }}
                >
                  <Film className="h-3.5 w-3.5" />
                  Video
                </button>
                <button
                  type="button"
                  onClick={() => setSurfaceMode('interactive')}
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition"
                  style={{
                    backgroundColor: surfaceMode === 'interactive' ? 'var(--accent)' : 'transparent',
                    color: surfaceMode === 'interactive' ? 'var(--accent-fg)' : 'var(--fg-muted)',
                  }}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Live Visual
                </button>
              </div>
            ) : (
              <span
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]"
                style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
              >
                Live Synced Visual
              </span>
            )}
          </div>

          <AnimatePresence mode="wait">
            {surfaceMode === 'video' && hasPrebuiltVideo && resolvedVideoUrl ? (
              <motion.div
                key="video-slot"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="overflow-hidden rounded-xl border bg-black"
                style={{ borderColor: 'var(--border)' }}
              >
                <video
                  ref={videoRef}
                  src={resolvedVideoUrl}
                  controls
                  className="aspect-video w-full"
                  onEnded={() => {
                    setSurfaceMode('interactive');
                    onJumpToExplore?.();
                  }}
                />
              </motion.div>
            ) : (
              <motion.div
                key="live-visual"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <InteractiveVisual
                  sandboxKind={lesson.sandboxKind}
                  mode="narration"
                  visualPhase={activeCue?.visualPhase ?? 0}
                  currentTime={snap.currentTime}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {activeCue?.equationLatex && (
              <motion.div
                key={activeCue.equationLatex}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mt-3.5 flex items-center justify-center rounded-xl border px-4 py-2.5"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface-elevated)',
                }}
              >
                <MathFormula latex={activeCue.equationLatex} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Pane: 3-Beat Visual Story Layout + Playback Controls */}
        <div className="studio-card flex flex-col gap-3.5 rounded-2xl p-4 sm:p-5">
          {/* Voice Engine Badge + Clock */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                style={{
                  borderColor: snap.isNeuralVoice ? 'var(--ok)' : 'var(--border)',
                  backgroundColor: snap.isNeuralVoice ? 'var(--ok-soft)' : 'var(--canvas-bg)',
                  color: snap.isNeuralVoice ? 'var(--ok)' : 'var(--fg-muted)',
                }}
              >
                {snap.isBuffering ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : snap.isNeuralVoice ? (
                  <Headphones className="h-3 w-3" />
                ) : (
                  <Volume2 className="h-3 w-3" />
                )}
                <span>{snap.isBuffering ? 'Synthesizing offline...' : snap.engineLabel}</span>
              </span>

              {onOpenVoiceSettings && (
                <button
                  type="button"
                  onClick={onOpenVoiceSettings}
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10.5px] font-medium transition hover:opacity-80"
                  style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
                >
                  <Settings2 className="h-3 w-3" />
                  {snap.isNeuralVoice ? 'Switch' : 'Offline Voice'}
                </button>
              )}
            </div>

            <span className="font-mono text-xs" style={{ color: 'var(--fg-muted)' }}>
              {formatClock(snap.currentTime)} / {formatClock(snap.duration)}
            </span>
          </div>

          {/* 3-BEAT VISUAL STORY */}
          <div className="space-y-2.5">
            {/* Beat 1: Example / Hook First */}
            <div
              className="rounded-xl border px-3.5 py-3"
              style={{
                borderColor: snap.activeCueIndex === 0 ? 'var(--accent-blue)' : 'var(--border)',
                backgroundColor: snap.activeCueIndex === 0 ? 'var(--accent-blue-soft)' : 'var(--canvas-bg)',
              }}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--accent-blue)' }}>
                <Sparkles className="h-3 w-3" />
                Beat 1 · Example First
              </div>
              <p className="mt-1 text-xs leading-relaxed font-medium sm:text-[13px]" style={{ color: 'var(--fg)' }}>
                {simplerAnalogyActive
                  ? everyday.headline + ' — ' + trimToCrispSentences(everyday.body, 1)
                  : trimToCrispSentences(hookCue?.text ?? lesson.analogySummary, 2)}
              </p>
            </div>

            {/* Beat 2: Crisp Definition + Tappable Key Terms */}
            <div
              className="rounded-xl border px-3.5 py-3"
              style={{
                borderColor: snap.activeCueIndex === 1 ? 'var(--border-strong)' : 'var(--border)',
                backgroundColor: 'var(--surface-elevated)',
              }}
            >
              <div className="text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
                Beat 2 · Crisp Definition
              </div>
              <p className="mt-1 text-xs leading-relaxed sm:text-[13px]" style={{ color: 'var(--fg)' }}>
                {trimToCrispSentences(definitionCue?.text ?? lesson.subtitle, 2)}
              </p>

              {keyTerms.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {keyTerms.map((term) => {
                    const active = selectedTerm === term;
                    return (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setSelectedTerm(active ? null : term)}
                        className="rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition active:scale-95"
                        style={{
                          borderColor: active ? 'var(--accent-blue)' : 'var(--border-strong)',
                          backgroundColor: active ? 'var(--accent-blue)' : 'var(--surface)',
                          color: active ? '#ffffff' : 'var(--fg)',
                        }}
                      >
                        {term}
                      </button>
                    );
                  })}
                </div>
              )}

              <AnimatePresence>
                {selectedTerm && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <p
                      className="mt-2 rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed"
                      style={{
                        borderColor: 'var(--accent-blue)',
                        backgroundColor: 'var(--accent-blue-soft)',
                        color: 'var(--fg)',
                      }}
                    >
                      <strong>{selectedTerm}:</strong>{' '}
                      {lookupTermGloss(selectedTerm, lesson.sandbox.keyInsight)}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Beat 3: Synced Micro-Animation beside Current Beat */}
            <div
              className="flex items-center gap-3 rounded-xl border px-3.5 py-2.5"
              style={{
                borderColor: snap.activeCueIndex >= 2 ? 'var(--accent-blue)' : 'var(--border)',
                backgroundColor: 'var(--canvas-bg)',
              }}
            >
              <BeatStoryVisual
                sandboxKind={lesson.sandboxKind}
                visualPhase={activeCue?.visualPhase ?? 0}
                isPlaying={snap.isPlaying}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
                  Beat 3 · Now Playing ({activeCue?.label ?? `Part ${snap.activeCueIndex + 1}`})
                </div>
                <p className="mt-0.5 line-clamp-3 text-xs leading-relaxed" style={{ color: 'var(--fg)' }}>
                  {activeCue ? trimToCrispSentences(activeCue.text, 2) : lesson.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Subtle Audio Waveform */}
          <WaveformVisualizer levels={snap.waveformLevels} isPlaying={snap.isPlaying} />

          {/* Interactive Scrubber */}
          <div className="relative flex items-center">
            <div
              className="relative h-1.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--slider-track)' }}
            >
              {smartReplay && (
                <div
                  className="absolute inset-y-0"
                  style={{
                    backgroundColor: 'var(--warn)',
                    opacity: 0.45,
                    left: `${(smartReplay.startTime / snap.duration) * 100}%`,
                    width: `${((smartReplay.endTime - smartReplay.startTime) / snap.duration) * 100}%`,
                  }}
                />
              )}
              <div
                className="h-full rounded-full"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={snap.duration}
              step={0.1}
              value={snap.currentTime}
              onChange={(e) => engineRef.current?.seek(parseFloat(e.target.value))}
              aria-label="Seek narration timeline"
              className="absolute inset-0 h-6 w-full cursor-pointer opacity-0"
            />
          </div>

          {/* Transport Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePlay()}
                className="studio-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
              >
                {snap.isPlaying ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    {snap.currentTime > 1 ? 'Resume' : 'Listen'}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.replayLast10Seconds()}
                className="studio-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Replay 10s
              </button>
            </div>

            <div
              className="inline-flex items-center gap-0.5 rounded-xl border p-1"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
            >
              {SPEEDS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => engineRef.current?.setSpeed(spd)}
                  className="rounded-lg px-2 py-1 text-xs font-semibold transition"
                  style={{
                    backgroundColor: snap.speed === spd ? 'var(--accent)' : 'transparent',
                    color: snap.speed === spd ? 'var(--accent-fg)' : 'var(--fg-muted)',
                  }}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Beat Jump Pills */}
          <div className="flex flex-wrap gap-1.5 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
            {lesson.captions.map((c, idx) => {
              const isCurrent = idx === snap.activeCueIndex;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    engineRef.current?.seek(c.startTime);
                    if (!snap.isPlaying) engineRef.current?.play();
                  }}
                  className="rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition"
                  style={{
                    borderColor: isCurrent ? 'var(--border-strong)' : 'var(--border)',
                    backgroundColor: isCurrent ? 'var(--surface-subtle)' : 'transparent',
                    color: isCurrent ? 'var(--fg)' : 'var(--fg-muted)',
                  }}
                >
                  {formatClock(c.startTime)} · {c.label ?? c.highlights[0] ?? `Beat ${idx + 1}`}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
