import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Film,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { CaptionCue, Lesson, PlaybackSpeed } from '../../types/lesson';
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
  smartReplay?: SmartReplayRequest | null;
  onClearSmartReplay?: () => void;
  onNarrationComplete?: () => void;
  onJumpToExplore?: () => void;
}

const SPEEDS: PlaybackSpeed[] = [0.75, 1, 1.25, 1.5];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

/**
 * Renders karaoke-style synced captions:
 *  - Words progressively light up in sync with `progress` across the cue window
 *  - Key intuition terms (`cue.highlights`) glow in electric cyan / violet
 */
function KaraokeCaptionLine({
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
    <p className="text-center text-base leading-relaxed font-medium text-slate-300 sm:text-lg">
      {segments.map((seg, i) => {
        const spoken = i <= activeWordCutoff;
        if (seg.isHighlight) {
          return (
            <span
              key={seg.idx}
              className={`mr-1.5 inline-block rounded px-1 transition-all duration-150 ${
                spoken
                  ? 'bg-cyan-400/18 text-cyan-200 shadow-[0_0_12px_rgba(0,240,255,0.22)]'
                  : 'text-cyan-300/75'
              }`}
            >
              {seg.word}
            </span>
          );
        }
        return (
          <span
            key={seg.idx}
            className={`mr-1.5 inline-block transition-colors duration-150 ${
              spoken ? 'text-white' : 'text-slate-400/75'
            }`}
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
  smartReplay,
  onClearSmartReplay,
  onNarrationComplete,
  onJumpToExplore,
}: HybridMediaStageProps) {
  const engineRef = useRef<HybridNarrationEngine | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [hasPrebuiltVideo, setHasPrebuiltVideo] = useState(false);
  const [surfaceMode, setSurfaceMode] = useState<'video' | 'interactive'>('interactive');

  const [snap, setSnap] = useState<NarrationStateSnapshot>({
    isPlaying: false,
    currentTime: 0,
    duration: lesson.durationSeconds,
    speed: 1,
    engineMode: 'speech-synthesis',
    activeCueIndex: 0,
    waveformLevels: Array.from({ length: 32 }, () => 0.14),
    loopEndTime: null,
  });

  // Probe optional prebuilt Manim / NotebookLM MP4 at lesson.videoUrl
  useEffect(() => {
    let cancelled = false;
    setHasPrebuiltVideo(false);
    setSurfaceMode('interactive');

    if (!lesson.videoUrl) return;
    fetch(lesson.videoUrl, { method: 'HEAD' })
      .then((res) => {
        if (cancelled) return;
        const ct = res.headers.get('content-type') ?? '';
        const valid = res.ok && (ct.startsWith('video/') || ct.includes('octet-stream')) && !ct.includes('text/html');
        if (valid) {
          setHasPrebuiltVideo(true);
          setSurfaceMode('video');
        }
      })
      .catch(() => {
        // No MP4 dropped in yet — stay smoothly in live InteractiveVisual mode
      });

    return () => {
      cancelled = true;
    };
  }, [lesson.videoUrl]);

  // Initialize Hybrid Sherpa-ONNX + Web Speech narration engine per lesson
  useEffect(() => {
    const engine = new HybridNarrationEngine({
      audioUrl: lesson.audioUrl,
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
  }, [lesson, onNarrationComplete]);

  // Execute Smart Replay jump cleanly whenever requested from Scenario Quiz
  useEffect(() => {
    if (!smartReplay || !engineRef.current) return;
    setSurfaceMode('interactive');
    engineRef.current.playSegment(smartReplay.startTime, smartReplay.endTime);
  }, [smartReplay]);

  // Keep optional MP4 playback speed synced
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = snap.speed;
    }
  }, [snap.speed]);

  const activeCue = lesson.captions[snap.activeCueIndex] ?? lesson.captions[0];
  const progressPct = snap.duration > 0 ? Math.min(100, (snap.currentTime / snap.duration) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Smart Replay Callout Banner (when jumped from a missed scenario question) */}
      <AnimatePresence>
        {smartReplay && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/12 px-4 py-3 text-sm"
          >
            <div className="flex items-center gap-2.5 text-amber-200">
              <Sparkles className="h-4 w-4 text-amber-400" />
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
                className="rounded-lg border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/30"
              >
                Return to Quiz
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hybrid Visual Surface (Prebuilt Manim/NotebookLM MP4 OR Live Audio-Synced Animation) */}
      <div className="glass-panel relative overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
              Physical Analogy • {lesson.analogyTitle}
            </span>
            <p className="mt-0.5 text-xs text-slate-400">{lesson.analogySummary}</p>
          </div>

          <div className="flex items-center gap-2">
            {hasPrebuiltVideo ? (
              <div className="inline-flex rounded-lg border border-slate-700/80 bg-slate-900/80 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSurfaceMode('video')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    surfaceMode === 'video'
                      ? 'bg-cyan-400/20 text-cyan-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  Video Clip
                </button>
                <button
                  type="button"
                  onClick={() => setSurfaceMode('interactive')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    surfaceMode === 'interactive'
                      ? 'bg-violet-500/25 text-violet-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Live Animation
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-400">
                <Sparkles className="h-3 w-3 text-cyan-400" />
                Live Synced Animation (Drop MP4 in <code className="text-slate-300">public/videos/</code>)
              </span>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {surfaceMode === 'video' && hasPrebuiltVideo && lesson.videoUrl ? (
            <motion.div
              key="video-slot"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="overflow-hidden rounded-xl border border-slate-800 bg-black"
            >
              <video
                ref={videoRef}
                src={lesson.videoUrl}
                controls
                className="aspect-video w-full"
                onEnded={() => {
                  // Transition seamlessly into interactive animation after prebuilt video ends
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
                lessonId={lesson.id}
                mode="narration"
                visualPhase={activeCue?.visualPhase ?? 0}
                currentTime={snap.currentTime}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Optional Synced KaTeX Visual Equation Overlay */}
        <AnimatePresence mode="wait">
          {activeCue?.equationLatex && (
            <motion.div
              key={activeCue.equationLatex}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mt-4 flex items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/10 px-4 py-2.5"
            >
              <MathFormula latex={activeCue.equationLatex} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Voice-First Audio Deck + Pulsing Waveform + Karaoke Captions */}
      <div className="glass-panel rounded-2xl p-5">
        {/* Karaoke Caption Display */}
        <div className="min-h-[82px] rounded-xl border border-slate-800/80 bg-[#070B14]/75 px-4 py-4">
          {activeCue && (
            <KaraokeCaptionLine cue={activeCue} currentTime={snap.currentTime} />
          )}
        </div>

        {/* Live Audio Waveform + Engine Mode Pill */}
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              {snap.engineMode === 'sherpa-audio' ? (
                <>
                  <Headphones className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Sherpa-ONNX Local Voiceover</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    Browser Speech Synthesis Fallback{' '}
                    <span className="text-slate-500">(drop Sherpa-ONNX WAV in public/audio/)</span>
                  </span>
                </>
              )}
            </span>
            <span className="font-mono text-slate-300">
              {formatClock(snap.currentTime)} / {formatClock(snap.duration)}
            </span>
          </div>

          <WaveformVisualizer
            levels={snap.waveformLevels}
            isPlaying={snap.isPlaying}
            accentHex={lesson.accentHex}
          />

          {/* Interactive Timeline Scrubber with Smart Replay Highlight */}
          <div className="relative flex items-center">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800">
              {smartReplay && (
                <div
                  className="absolute inset-y-0 bg-amber-400/35"
                  style={{
                    left: `${(smartReplay.startTime / snap.duration) * 100}%`,
                    width: `${((smartReplay.endTime - smartReplay.startTime) / snap.duration) * 100}%`,
                  }}
                />
              )}
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00F0FF] via-[#8B5CF6] to-[#10B981]"
                style={{ width: `${progressPct}%` }}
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
              className="absolute inset-0 h-5 w-full cursor-pointer opacity-0"
            />
          </div>

          {/* Transport Controls: Play/Pause, Replay Last 10s, Speed Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePlay()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
              >
                {snap.isPlaying ? (
                  <>
                    <Pause className="h-4 w-4 fill-slate-950" />
                    Pause Narration
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-slate-950" />
                    {snap.currentTime > 1 ? 'Resume Narration' : 'Listen & Watch'}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.replayLast10Seconds()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Replay 10s
              </button>
            </div>

            {/* Playback Speed Controls: 0.75x, 1x, 1.25x, 1.5x */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/70 p-1">
              {SPEEDS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => engineRef.current?.setSpeed(spd)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    snap.speed === spd
                      ? 'bg-cyan-400/20 text-cyan-200 shadow-inner'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clickable Caption Chapters */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-3">
          {lesson.captions.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                engineRef.current?.seek(c.startTime);
                if (!snap.isPlaying) engineRef.current?.play();
              }}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                idx === snap.activeCueIndex
                  ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-200'
                  : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              {formatClock(c.startTime)} • {c.highlights[0] ?? `Part ${idx + 1}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
