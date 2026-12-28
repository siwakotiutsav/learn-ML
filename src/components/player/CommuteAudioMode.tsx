import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import type {
  CurriculumIndex,
  CurriculumStage,
  Lesson,
  MediaManifest,
  PlaybackSpeed,
} from '../../types/lesson';
import { assetUrl } from '../../lib/assetUrl';
import { loadLessonById } from '../../lib/curriculum';
import {
  HybridNarrationEngine,
  type NarrationStateSnapshot,
} from '../../lib/audioEngine';
import { WaveformVisualizer } from './WaveformVisualizer';

interface CommuteAudioModeProps {
  curriculum: CurriculumIndex;
  initialStageNumber: number;
  mediaManifest: MediaManifest;
  onOpenVoiceSettings: () => void;
  onBack: () => void;
}

const SPEEDS: PlaybackSpeed[] = [0.75, 1, 1.25, 1.5];

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

export function CommuteAudioMode({
  curriculum,
  initialStageNumber,
  mediaManifest,
  onOpenVoiceSettings,
  onBack,
}: CommuteAudioModeProps) {
  const [stageNum, setStageNum] = useState<number>(initialStageNumber);
  const [trackIndex, setTrackIndex] = useState<number>(0);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const [loadedLesson, setLoadedLesson] = useState<Lesson | null>(null);
  const [loadingTrack, setLoadingTrack] = useState<boolean>(false);

  const engineRef = useRef<HybridNarrationEngine | null>(null);
  const wantAutoPlayRef = useRef<boolean>(false);

  const stage: CurriculumStage =
    curriculum.stages.find((s) => s.stageNumber === stageNum) ?? curriculum.stages[0];
  const trackSummary = stage.lessons[trackIndex] ?? stage.lessons[0];

  const [snap, setSnap] = useState<NarrationStateSnapshot>({
    isPlaying: false,
    currentTime: 0,
    duration: trackSummary?.durationSeconds ?? 60,
    speed: 1,
    engineMode: 'speech-synthesis',
    engineLabel: 'Fallback TTS',
    isNeuralVoice: false,
    isBuffering: false,
    activeCueIndex: 0,
    waveformLevels: Array.from({ length: 32 }, () => 0.12),
    loopEndTime: null,
  });

  const handleNextTrack = useCallback(() => {
    wantAutoPlayRef.current = true;
    setTrackIndex((i) => (i + 1 < stage.lessons.length ? i + 1 : 0));
  }, [stage.lessons.length]);

  const handlePrevTrack = useCallback(() => {
    wantAutoPlayRef.current = true;
    setTrackIndex((i) => (i > 0 ? i - 1 : stage.lessons.length - 1));
  }, [stage.lessons.length]);

  // Load full lesson payload whenever track changes
  useEffect(() => {
    if (!trackSummary) return;
    let cancelled = false;
    setLoadingTrack(true);
    loadLessonById(trackSummary.id)
      .then((lesson) => {
        if (cancelled) return;
        setLoadedLesson(lesson);
        setLoadingTrack(false);
      })
      .catch(() => {
        if (!cancelled) setLoadingTrack(false);
      });
    return () => {
      cancelled = true;
    };
  }, [trackSummary]);

  // Wire narration engine + continuous chapter auto-advance
  useEffect(() => {
    if (!loadedLesson) return;
    const hasLocalAudio = mediaManifest.audio.includes(loadedLesson.id);
    const engine = new HybridNarrationEngine({
      lessonId: loadedLesson.id,
      audioUrl: assetUrl(loadedLesson.audioUrl),
      hasLocalAudio,
      captions: loadedLesson.captions,
      duration: loadedLesson.durationSeconds,
      onUpdate: setSnap,
      onEnded: () => {
        if (autoAdvance && trackIndex + 1 < stage.lessons.length) {
          wantAutoPlayRef.current = true;
          setTrackIndex((i) => i + 1);
        }
      },
    });
    engine.setSpeed(speed);
    engineRef.current = engine;

    if (wantAutoPlayRef.current) {
      wantAutoPlayRef.current = false;
      setTimeout(() => engine.play(), 150);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedLesson, autoAdvance]);

  // Wire Lock-Screen & Bluetooth Media Session API controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !loadedLesson) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `#${loadedLesson.orderIndex} ${loadedLesson.title}`,
        artist: 'Machine Learning by Utsav',
        album: stage.title,
      });
      navigator.mediaSession.playbackState = snap.isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => engineRef.current?.play());
      navigator.mediaSession.setActionHandler('pause', () => engineRef.current?.pause());
      navigator.mediaSession.setActionHandler('previoustrack', handlePrevTrack);
      navigator.mediaSession.setActionHandler('nexttrack', handleNextTrack);
      navigator.mediaSession.setActionHandler('seekbackward', () =>
        engineRef.current?.replayLast10Seconds(),
      );
      navigator.mediaSession.setActionHandler('seekforward', () =>
        engineRef.current?.seek(snap.currentTime + 10),
      );
    } catch {
      // Ignore partial MediaSession support
    }
  }, [loadedLesson, stage.title, snap.isPlaying, snap.currentTime, handlePrevTrack, handleNextTrack]);

  const activeCue = loadedLesson?.captions[snap.activeCueIndex];
  const progressPct =
    snap.duration > 0 ? Math.min(100, (snap.currentTime / snap.duration) * 100) : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-28 lg:pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="studio-btn-secondary inline-flex h-11 w-11 items-center justify-center rounded-xl"
            aria-label="Back to Roadmap"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
              Eyes-Free Commute Audio Mode
            </div>
            <h1 className="text-2xl font-semibold">Continuous Chapter Playlist</h1>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenVoiceSettings}
          className="studio-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
        >
          {snap.isNeuralVoice ? (
            <Headphones className="h-3.5 w-3.5" style={{ color: 'var(--ok)' }} />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
          {snap.engineLabel}
        </button>
      </div>

      {/* Chapter Selector */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {curriculum.stages.map((st) => {
          const active = st.stageNumber === stageNum;
          return (
            <button
              key={st.stageId}
              type="button"
              onClick={() => {
                setStageNum(st.stageNumber);
                setTrackIndex(0);
              }}
              className="min-h-[40px] shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                color: active ? 'var(--accent-fg)' : 'var(--fg-muted)',
              }}
            >
              Track {st.stageNumber} ({st.lessons.length})
            </button>
          );
        })}
      </div>

      {/* Large Eyes-Free Now Playing Deck */}
      <section className="studio-card space-y-5 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
              {stage.title} · Lesson {trackIndex + 1} of {stage.lessons.length}
            </div>
            <h2 className="mt-1 text-2xl font-semibold sm:text-3xl">
              #{trackSummary?.orderIndex} {trackSummary?.title}
            </h2>
            <p className="mt-1 text-xs sm:text-sm" style={{ color: 'var(--fg-muted)' }}>
              {trackSummary?.analogyTitle} · Lock-screen &amp; Bluetooth media controls active
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
            <input
              type="checkbox"
              checked={autoAdvance}
              onChange={(e) => setAutoAdvance(e.target.checked)}
              className="h-4 w-4 accent-current"
            />
            Auto-advance chapter
          </label>
        </div>

        {/* Live Spoken Caption */}
        <div
          className="min-h-[96px] rounded-xl border p-4 text-sm leading-relaxed sm:text-base"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
        >
          {loadingTrack ? (
            <span className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading narration script...
            </span>
          ) : (
            activeCue?.text ?? trackSummary?.subtitle
          )}
        </div>

        <WaveformVisualizer levels={snap.waveformLevels} isPlaying={snap.isPlaying} />

        {/* Timeline Scrubber */}
        <div className="space-y-1.5">
          <div className="relative flex items-center">
            <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--slider-track)' }}>
              <div className="h-full rounded-full" style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }} />
            </div>
            <input
              type="range"
              min={0}
              max={snap.duration}
              step={0.1}
              value={snap.currentTime}
              onChange={(e) => engineRef.current?.seek(parseFloat(e.target.value))}
              aria-label="Commute audio scrubber"
              className="absolute inset-0 h-8 w-full cursor-pointer opacity-0"
            />
          </div>
          <div className="flex justify-between font-mono text-xs" style={{ color: 'var(--fg-muted)' }}>
            <span>{fmtClock(snap.currentTime)}</span>
            <span>{fmtClock(snap.duration)}</span>
          </div>
        </div>

        {/* Oversized Eyes-Free Transport Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={handlePrevTrack}
            className="studio-btn-secondary flex h-14 w-14 items-center justify-center rounded-2xl"
            aria-label="Previous lesson"
          >
            <SkipBack className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.replayLast10Seconds()}
            className="studio-btn-secondary flex h-14 items-center gap-1 rounded-2xl px-4 text-xs font-semibold"
            aria-label="Replay last 10 seconds"
          >
            <RotateCcw className="h-4 w-4" />
            10s
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.togglePlay()}
            className="studio-btn-primary flex h-16 min-w-[136px] items-center justify-center gap-2 rounded-2xl px-6 text-base font-semibold"
          >
            {snap.isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            {snap.isPlaying ? 'Pause' : 'Play'}
          </button>

          <button
            type="button"
            onClick={handleNextTrack}
            className="studio-btn-secondary flex h-14 w-14 items-center justify-center rounded-2xl"
            aria-label="Next lesson"
          >
            <SkipForward className="h-5 w-5" />
          </button>
        </div>

        {/* Speed Selector */}
        <div className="flex justify-center">
          <div
            className="inline-flex items-center gap-1 rounded-xl border p-1"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
          >
            {SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => {
                  setSpeed(spd);
                  engineRef.current?.setSpeed(spd);
                }}
                className="min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition"
                style={{
                  backgroundColor: speed === spd ? 'var(--accent)' : 'transparent',
                  color: speed === spd ? 'var(--accent-fg)' : 'var(--fg-muted)',
                }}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Up Next Playlist Queue */}
      <section className="studio-card rounded-2xl p-4 sm:p-5">
        <h3 className="mb-3 text-sm font-semibold">
          Chapter Queue ({stage.lessons.length} audio lessons)
        </h3>
        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
          {stage.lessons.map((item, idx) => {
            const active = idx === trackIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  wantAutoPlayRef.current = true;
                  setTrackIndex(idx);
                }}
                className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left text-xs transition"
                style={{
                  borderColor: active ? 'var(--fg)' : 'var(--border)',
                  backgroundColor: active ? 'var(--surface-subtle)' : 'var(--canvas-bg)',
                  color: active ? 'var(--fg)' : 'var(--fg-muted)',
                }}
              >
                <span className="truncate font-medium">
                  <span className="mr-2 font-mono opacity-65">#{item.orderIndex}</span>
                  {item.title}
                </span>
                <span className="shrink-0 font-mono text-[11px]">
                  {active && snap.isPlaying ? 'Playing' : `${Math.ceil(item.durationSeconds / 60)}m`}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
