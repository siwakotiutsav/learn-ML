import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Film,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import type { CaptionCue, Lesson, MediaManifest, PlaybackSpeed } from '../../types/lesson';
import { assetUrl } from '../../lib/assetUrl';
import {
  HybridNarrationEngine,
  type NarrationStateSnapshot,
} from '../../lib/audioEngine';
import { MathFormula } from '../ui/MathFormula';
import { InteractiveVisual } from '../visuals/InteractiveVisual';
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
  onClearSmartReplay?: () => void;
  onNarrationComplete?: () => void;
  onJumpToExplore?: () => void;
  onOpenVoiceSettings?: () => void;
}

const SPEEDS: PlaybackSpeed[] = [0.75, 1, 1.25, 1.5];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function SyncedCaptionLine({
  cue,
  currentTime,
}: {
  cue: CaptionCue;
  currentTime: number;
}) {
  const duration = Math.max(0.5, cue.endTime - cue.startTime);
  const progress = Math.max(0, Math.min(1, (currentTime - cue.startTime) / duration));

  const segments = useMemo(() => {
    const words = cue.text.split(' ');
    const highlightLower = cue.highlights.map((h) => h.toLowerCase());
    return words.map((word, idx) => {
      const clean = word.replace(/[^a-zA-Z0-9-]/g, '').toLowerCase();
      const isHighlight =
        clean.length > 2 &&
        highlightLower.some((phrase) =>
          phrase.split(/\s+/).some((tok) => tok.replace(/[^a-zA-Z0-9-]/g, '') === clean),
        );
      return { word, idx, isHighlight };
    });
  }, [cue]);

  const activeWordCutoff = Math.floor(progress * segments.length);

  return (
    <p className="text-[15px] leading-relaxed font-medium sm:text-base">
      {segments.map((seg, i) => {
        const spoken = i <= activeWordCutoff;
        if (seg.isHighlight) {
          return (
            <span
              key={seg.idx}
              className="mr-1.5 inline-block rounded px-1 transition-colors duration-150"
              style={{
                backgroundColor: spoken ? 'var(--accent-blue-soft)' : 'transparent',
                color: spoken ? 'var(--accent-blue)' : 'var(--fg)',
                fontWeight: 600,
              }}
            >
              {seg.word}
            </span>
          );
        }
        return (
          <span
            key={seg.idx}
            className="mr-1.5 inline-block transition-colors duration-150"
            style={{ color: spoken ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            {seg.word}
          </span>
        );
      })}
    </p>
  );
}

export function HybridMediaStage({
  lesson,
  mediaManifest,
  smartReplay,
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

      {/* Adaptive Two-Pane Layout on Tablets & Desktops */}
      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr] xl:items-start">
        {/* Left Pane: Hybrid Video / Live Synced Visual */}
        <div className="studio-card rounded-2xl p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2">
            <div>
              <span
                className="text-[11px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--fg-muted)' }}
              >
                Physical Analogy · {lesson.analogyTitle}
              </span>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--fg-faint)' }}>
                {lesson.analogySummary}
              </p>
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
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]"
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

          {/* Synced KaTeX Equation Overlay */}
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

        {/* Right Pane: Voice Narration Controls + Synced Captions + Chapters */}
        <div className="studio-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
          {/* Active Voice Engine Indicator + 1-Tap Link to Voice Settings */}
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
                  {snap.isNeuralVoice ? 'Switch Voice' : 'Get Neural Voice'}
                </button>
              )}
            </div>

            <span className="font-mono text-xs" style={{ color: 'var(--fg-muted)' }}>
              {formatClock(snap.currentTime)} / {formatClock(snap.duration)}
            </span>
          </div>

          {/* Synced Caption Box */}
          <div
            className="min-h-[116px] rounded-xl border p-4"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
          >
            {activeCue && (
              <SyncedCaptionLine cue={activeCue} currentTime={snap.currentTime} />
            )}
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

          {/* Timestamp Chapters */}
          <div className="space-y-1.5 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
              Narration Segments
            </div>
            <div className="flex flex-wrap gap-1.5">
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
                    {formatClock(c.startTime)} · {c.label ?? c.highlights[0] ?? `Part ${idx + 1}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
