import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Flame,
  Headphones,
  Layers,
  Lightbulb,
  Mic,
  Sigma,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import type {
  Lesson,
  LessonId,
  LessonStage,
  LessonSummary,
  MediaManifest,
  PythonQuizQuestion,
  ScenarioQuizQuestion,
  VisualFlashcard,
} from '../../types/lesson';
import {
  getAdaptiveLessonMasteryPercent,
  type AdaptiveAttemptResult,
  type AdaptiveStore,
  type ReviewQuality,
} from '../../lib/adaptiveEngine';
import {
  getCompanionMeta,
  type CompanionId,
  type CompanionMood,
  type CompanionSettings,
} from '../../lib/companionStore';
import { MathFormula } from '../ui/MathFormula';
import { InteractiveFormulaBar } from '../ui/InteractiveFormulaBar';
import { CompanionFigure } from '../companions/CompanionFigure';
import {
  AriaMathOverlay,
  EntropyRescueModal,
  getEverydayAnalogy,
} from '../companions/CompanionPowerOverlays';
import { InteractiveVisual } from '../visuals/InteractiveVisual';
import { PythonOptionalStage } from '../python/PythonOptionalStage';
import { VisualFlashcards } from '../review/VisualFlashcards';
import { ScenarioQuiz } from '../review/ScenarioQuiz';
import { MisconceptionTrapCard } from '../review/MisconceptionTrapCard';
import { ExplainItBackCheck } from '../review/ExplainItBackCheck';
import { HybridMediaStage, type SmartReplayRequest } from './HybridMediaStage';

interface LessonPlayerProps {
  lesson: Lesson;
  totalLessons: number;
  prevLesson: LessonSummary | null;
  nextLesson: LessonSummary | null;
  lessonMap: Map<LessonId, LessonSummary>;
  mediaManifest: MediaManifest;
  initialStage?: LessonStage;
  adaptiveStore: AdaptiveStore;
  companionSettings: CompanionSettings;
  onRateFlashcard: (card: VisualFlashcard, quality: ReviewQuality) => void;
  onRecordCodeQuiz: (q: PythonQuizQuestion, quality: ReviewQuality) => void;
  onRecordQuiz: (
    q: ScenarioQuizQuestion,
    quality: ReviewQuality,
    responseMs: number,
  ) => AdaptiveAttemptResult;
  onCompleteStage: (stage: LessonStage) => void;
  onStageChange?: (stage: LessonStage) => void;
  onNavigateLesson: (lessonId: LessonId, stage?: LessonStage) => void;
  onOpenVoiceSettings: () => void;
  onBackToDashboard: () => void;
}

export function LessonPlayer({
  lesson,
  totalLessons,
  prevLesson,
  nextLesson,
  lessonMap,
  mediaManifest,
  initialStage = 'intuition',
  adaptiveStore,
  companionSettings,
  onRateFlashcard,
  onRecordCodeQuiz,
  onRecordQuiz,
  onCompleteStage,
  onStageChange,
  onNavigateLesson,
  onOpenVoiceSettings,
  onBackToDashboard,
}: LessonPlayerProps) {
  const hasPython = Boolean(lesson.pythonLab);

  const stages = useMemo(() => {
    const base: {
      id: LessonStage;
      step: number;
      label: string;
      optional?: boolean;
      icon: typeof Headphones;
    }[] = [
      { id: 'intuition', step: 1, label: 'Listen', icon: Headphones },
      { id: 'explore', step: 2, label: 'Explore', icon: SlidersHorizontal },
    ];
    if (hasPython) {
      base.push({ id: 'python', step: 3, label: 'Python', optional: true, icon: Code2 });
    }
    base.push(
      { id: 'recall', step: hasPython ? 4 : 3, label: 'Flashcards', icon: Layers },
      { id: 'reinforce', step: hasPython ? 5 : 4, label: 'Reinforce', icon: Compass },
    );
    return base;
  }, [hasPython]);

  const resolvedInitial: LessonStage =
    initialStage === 'python' && !hasPython ? 'explore' : initialStage;

  const [stage, setStage] = useState<LessonStage>(resolvedInitial);
  const [smartReplay, setSmartReplay] = useState<SmartReplayRequest | null>(null);
  const [companionMood, setCompanionMood] = useState<CompanionMood>('idle');
  const [companionMsg, setCompanionMsg] = useState<string | undefined>(undefined);
  const [showExplainMic, setShowExplainMic] = useState(false);

  // Interactive Companion Powers state
  const [breakItNonce, setBreakItNonce] = useState(0);
  const [mathOverlayOpen, setMathOverlayOpen] = useState(false);
  const [simplerAnalogyActive, setSimplerAnalogyActive] = useState(false);
  const [rescueOpen, setRescueOpen] = useState(false);

  useEffect(() => {
    setStage(resolvedInitial);
    setSmartReplay(null);
    setCompanionMood('idle');
    setCompanionMsg(undefined);
    setShowExplainMic(false);
    setBreakItNonce(0);
    setMathOverlayOpen(false);
    setSimplerAnalogyActive(false);
    setRescueOpen(false);
  }, [lesson.id, resolvedInitial]);

  const activeMeta = getCompanionMeta(companionSettings.activeCompanion);
  const everyday = useMemo(() => getEverydayAnalogy(lesson), [lesson]);

  const handleVisualReaction = useCallback((mood: CompanionMood, message?: string) => {
    setCompanionMood(mood);
    if (message) setCompanionMsg(message);
  }, []);

  const triggerCompanionPower = useCallback(
    (powerId: CompanionId) => {
      if (powerId === 'scout') {
        // Jump directly to Explore sandbox and trigger extreme edge case
        setStage('explore');
        onStageChange?.('explore');
        setBreakItNonce((n) => n + 1);
        setCompanionMood('diverging');
        setCompanionMsg(
          'Scout broke it! Inspect this extreme edge case to see why the concept fails when pushed too far.',
        );
      } else if (powerId === 'aria') {
        setMathOverlayOpen(true);
        setCompanionMood('exploring');
        setCompanionMsg('Aria opened the full KaTeX formula breakdown.');
      } else if (powerId === 'bram') {
        setSimplerAnalogyActive((prev) => {
          const next = !prev;
          setCompanionMood(next ? 'celebrating' : 'idle');
          setCompanionMsg(
            next
              ? `Bram switched to plain everyday mode: "${everyday.headline}".`
              : 'Switched back to the standard technical analogy.',
          );
          return next;
        });
      } else if (powerId === 'entropy') {
        setRescueOpen(true);
        setCompanionMood('warning');
        setCompanionMsg('Entropy launched a 60-second 3-card lightning rescue!');
      }
    },
    [everyday.headline, onStageChange],
  );

  const mastery = getAdaptiveLessonMasteryPercent(lesson, adaptiveStore);
  const completedStages = adaptiveStore.completedStages[lesson.id] ?? [];

  const goStage = (next: LessonStage) => {
    if (next !== 'intuition') setSmartReplay(null);
    setStage(next);
    onStageChange?.(next);
    if (next === 'explore') {
      setCompanionMood('exploring');
      setCompanionMsg('Drag variables directly inside the formula or sandbox to see how the geometry bends.');
    } else if (next === 'reinforce') {
      setCompanionMood('idle');
      setCompanionMsg(undefined);
    }
  };

  const handleSmartReplay = (q: ScenarioQuizQuestion) => {
    setSmartReplay({
      startTime: q.replayStart,
      endTime: q.replayEnd,
      label: q.replayLabel,
      nonce: Date.now(),
    });
    setStage('intuition');
    onStageChange?.('intuition');
  };

  const handleQuizWithReaction = (
    q: ScenarioQuizQuestion,
    quality: ReviewQuality,
    responseMs: number,
  ): AdaptiveAttemptResult => {
    const res = onRecordQuiz(q, quality, responseMs);
    if (quality >= 3) {
      setCompanionMood('celebrating');
      setCompanionMsg('Clean intuition! Your mastery & stability just climbed.');
    } else {
      setCompanionMood('empathetic');
      setCompanionMsg('Tricky angle—try the 1-tap audio replay or continue ahead anytime.');
    }
    return res;
  };

  const prereqSummaries = lesson.prerequisites
    .map((pid) => lessonMap.get(pid))
    .filter((x): x is LessonSummary => Boolean(x));

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-28 lg:pb-12">
      {/* Lesson Header */}
      <div className="space-y-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="studio-btn-secondary inline-flex h-11 w-11 items-center justify-center rounded-xl"
              aria-label="Back to Skill Tree"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="text-xs font-medium" style={{ color: 'var(--fg-muted)' }}>
                {lesson.stageTitle} · Lesson #{lesson.orderIndex} of {totalLessons} · {lesson.analogyTitle}
              </div>
              <h1 className="text-2xl font-semibold sm:text-3xl">{lesson.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <CompanionFigure
              companion={companionSettings.activeCompanion}
              displayMode={companionSettings.displayMode}
              mood={companionMood}
              size="sm"
              onClick={() => triggerCompanionPower(companionSettings.activeCompanion)}
              title={`Tap ${activeMeta.name}: ${activeMeta.powerName} — ${activeMeta.powerDescription}`}
              powerBadge={activeMeta.powerName}
            />
            <div
              className="flex items-center gap-3 rounded-xl border px-3.5 py-2"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              <div className="text-right">
                <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  Mastery
                </div>
                <div className="font-mono text-sm font-semibold">{mastery}%</div>
              </div>
              <div
                className="h-2 w-20 overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--ring-track)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(4, mastery)}%`,
                    backgroundColor: mastery >= 75 ? 'var(--ok)' : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* 1-Tap Companion Powers Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
            Powers:
          </span>
          <button
            type="button"
            onClick={() => triggerCompanionPower('scout')}
            className="inline-flex min-h-[34px] touch-manipulation items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition hover:border-[var(--danger)] active:scale-95"
            style={{
              borderColor: companionMood === 'diverging' ? 'var(--danger)' : 'var(--border)',
              backgroundColor: companionMood === 'diverging' ? 'var(--danger-soft)' : 'var(--surface)',
              color: companionMood === 'diverging' ? 'var(--danger)' : 'var(--fg)',
            }}
          >
            <Flame className="h-3 w-3" />
            Scout · Break It
          </button>
          <button
            type="button"
            onClick={() => triggerCompanionPower('aria')}
            className="inline-flex min-h-[34px] touch-manipulation items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition hover:border-[var(--accent-blue)] active:scale-95"
            style={{
              borderColor: mathOverlayOpen ? 'var(--accent-blue)' : 'var(--border)',
              backgroundColor: mathOverlayOpen ? 'var(--accent-blue-soft)' : 'var(--surface)',
              color: mathOverlayOpen ? 'var(--accent-blue)' : 'var(--fg)',
            }}
          >
            <Sigma className="h-3 w-3" />
            Aria · Show the Math
          </button>
          <button
            type="button"
            onClick={() => triggerCompanionPower('bram')}
            className="inline-flex min-h-[34px] touch-manipulation items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition hover:border-[var(--ok)] active:scale-95"
            style={{
              borderColor: simplerAnalogyActive ? 'var(--ok)' : 'var(--border)',
              backgroundColor: simplerAnalogyActive ? 'var(--ok-soft)' : 'var(--surface)',
              color: simplerAnalogyActive ? 'var(--ok)' : 'var(--fg)',
            }}
          >
            <Lightbulb className="h-3 w-3" />
            Bram · Simpler Analogy
          </button>
          <button
            type="button"
            onClick={() => triggerCompanionPower('entropy')}
            className="inline-flex min-h-[34px] touch-manipulation items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition hover:border-[var(--warn)] active:scale-95"
            style={{
              borderColor: rescueOpen ? 'var(--warn)' : 'var(--border)',
              backgroundColor: rescueOpen ? 'var(--warn-soft)' : 'var(--surface)',
              color: rescueOpen ? 'var(--warn)' : 'var(--fg)',
            }}
          >
            <Zap className="h-3 w-3" />
            Entropy · 60-Sec Rescue
          </button>
        </div>

        {/* Gentle, Non-Blocking "Recommended first" Guidance */}
        {prereqSummaries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
              Recommended first:
            </span>
            {prereqSummaries.map((p) => {
              const pMastery = getAdaptiveLessonMasteryPercent(p, adaptiveStore);
              const flagged = Boolean(adaptiveStore.concepts[p.id]?.flaggedByDependent);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onNavigateLesson(p.id, 'intuition')}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium transition hover:opacity-80"
                  style={{
                    borderColor: flagged ? 'var(--warn)' : 'var(--border)',
                    backgroundColor: flagged ? 'var(--warn-soft)' : 'var(--surface)',
                    color: 'var(--fg)',
                  }}
                >
                  <span className="font-mono opacity-65">#{p.orderIndex}</span>
                  <span>{p.title}</span>
                  <span
                    className="font-mono text-[10px]"
                    style={{ color: pMastery >= 75 ? 'var(--ok)' : 'var(--fg-muted)' }}
                  >
                    {pMastery}%
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Flexible 5-Stage Non-Blocking Tabs */}
      <nav
        aria-label="Lesson Stages"
        className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:overflow-visible"
        style={{
          gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))`,
        }}
      >
        {stages.map((s) => {
          const Icon = s.icon;
          const active = stage === s.id;
          const done = completedStages.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goStage(s.id)}
              className="flex min-h-[54px] shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition sm:shrink"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                color: active ? 'var(--accent-fg)' : 'var(--fg)',
              }}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: active
                    ? 'rgba(128,128,128,0.18)'
                    : done
                      ? 'var(--ok-soft)'
                      : 'var(--surface-subtle)',
                  color: active ? 'var(--accent-fg)' : done ? 'var(--ok)' : 'var(--fg-muted)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider uppercase opacity-70">
                  {s.optional ? 'Optional' : `Step ${s.step}`}
                </div>
                <div className="truncate text-xs font-semibold sm:text-sm">{s.label}</div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Stage Body */}
      <AnimatePresence mode="wait">
        {stage === 'intuition' && (
          <motion.section
            key="stage-intuition"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <HybridMediaStage
              lesson={lesson}
              mediaManifest={mediaManifest}
              smartReplay={smartReplay}
              simplerAnalogyActive={simplerAnalogyActive}
              onToggleSimplerAnalogy={() => triggerCompanionPower('bram')}
              onClearSmartReplay={() => {
                setSmartReplay(null);
                goStage('reinforce');
              }}
              onNarrationComplete={() => onCompleteStage('intuition')}
              onJumpToExplore={() => {
                onCompleteStage('intuition');
                goStage('explore');
              }}
              onOpenVoiceSettings={onOpenVoiceSettings}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onCompleteStage('intuition');
                  goStage('explore');
                }}
                className="studio-btn-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                Next: Explore Sandbox
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.section>
        )}

        {stage === 'explore' && (
          <motion.section
            key="stage-explore"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <div className="studio-card space-y-5 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <span
                    className="text-[11px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    Interactive Geometric Sandbox
                  </span>
                  <h2 className="mt-1 text-xl font-semibold sm:text-2xl">
                    {lesson.sandbox.title}
                  </h2>
                  <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
                    {lesson.sandbox.objective}
                  </p>
                </div>

                <div
                  className="max-w-full overflow-x-auto rounded-xl border px-4 py-2.5 text-center"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                >
                  <div
                    className="mb-1 text-[10px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {lesson.coreEquation.label}
                  </div>
                  <MathFormula latex={lesson.coreEquation.latex} />
                </div>
              </div>

              {/* Interactive Formula Variable Scrubber + Live Graph Underneath */}
              {simplerAnalogyActive && (
                <div
                  className="rounded-xl border px-4 py-3 text-xs leading-relaxed"
                  style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--ok-soft)', color: 'var(--fg)' }}
                >
                  <strong>Bram&apos;s Everyday Analogy — {everyday.headline}:</strong> {everyday.body}{' '}
                  <span className="font-semibold">{everyday.takeaway}</span>
                </div>
              )}

              {companionMsg && companionSettings.displayMode !== 'off' && (
                <CompanionFigure
                  companion={companionSettings.activeCompanion}
                  displayMode={companionSettings.displayMode}
                  mood={companionMood}
                  message={companionMsg}
                  size="sm"
                />
              )}

              <InteractiveFormulaBar
                sandboxKind={lesson.sandboxKind}
                onInteract={() => {
                  setCompanionMood('exploring');
                  setCompanionMsg('Notice how dragging that single variable reshapes the live curve below.');
                }}
              />

              <InteractiveVisual
                sandboxKind={lesson.sandboxKind}
                mode="sandbox"
                visualPhase={3}
                breakItNonce={breakItNonce}
                onReaction={handleVisualReaction}
              />

              <div
                className="rounded-xl border px-4 py-3 text-xs leading-relaxed"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface-elevated)',
                  color: 'var(--fg-muted)',
                }}
              >
                <strong style={{ color: 'var(--fg)' }}>Key Observation: </strong>
                {lesson.sandbox.keyInsight}
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-3">
              <button
                type="button"
                onClick={() => goStage('intuition')}
                className="studio-btn-secondary inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
              >
                <ArrowLeft className="h-4 w-4" />
                Listen
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {hasPython && (
                  <button
                    type="button"
                    onClick={() => {
                      onCompleteStage('explore');
                      goStage('recall');
                    }}
                    className="studio-btn-secondary inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium"
                  >
                    Skip Python → Flashcards
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onCompleteStage('explore');
                    goStage(hasPython ? 'python' : 'recall');
                  }}
                  className="studio-btn-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold"
                >
                  {hasPython ? 'Next: Python (Optional)' : 'Next: Flashcards'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.section>
        )}

        {stage === 'python' && lesson.pythonLab && (
          <motion.section
            key="stage-python"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <PythonOptionalStage
              lab={lesson.pythonLab}
              onRecordCodeQuiz={(q, quality) => {
                onRecordCodeQuiz(q, quality);
                setCompanionMood(quality >= 3 ? 'celebrating' : 'empathetic');
              }}
              onBackToExplore={() => goStage('explore')}
              onSkipToFlashcards={() => {
                onCompleteStage('python');
                goStage('recall');
              }}
            />
          </motion.section>
        )}

        {stage === 'recall' && (
          <motion.section
            key="stage-recall"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <VisualFlashcards
              flashcards={lesson.flashcards}
              srsStore={adaptiveStore}
              onRateCard={(card, q) => {
                onRateFlashcard(card, q);
                setCompanionMood(q >= 4 ? 'celebrating' : q === 1 ? 'empathetic' : 'idle');
              }}
              onCompleteStage={() => {
                onCompleteStage('recall');
                goStage('reinforce');
              }}
            />
          </motion.section>
        )}

        {stage === 'reinforce' && (
          <motion.section
            key="stage-reinforce"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            {companionMsg && companionSettings.displayMode !== 'off' && (
              <div className="mx-auto max-w-3xl">
                <CompanionFigure
                  companion={companionSettings.activeCompanion}
                  displayMode={companionSettings.displayMode}
                  mood={companionMood}
                  message={companionMsg}
                  size="sm"
                />
              </div>
            )}

            <ScenarioQuiz
              lessonId={lesson.id}
              questions={lesson.quiz}
              adaptiveStore={adaptiveStore}
              onRecordAnswer={handleQuizWithReaction}
              onSmartReplay={handleSmartReplay}
              onOpenPrerequisite={(pid) => onNavigateLesson(pid, 'recall')}
              onFinishLesson={() => {
                onCompleteStage('reinforce');
                setCompanionMood('celebrating');
                if (nextLesson) {
                  onNavigateLesson(nextLesson.id, 'intuition');
                } else {
                  onBackToDashboard();
                }
              }}
            />

            {/* Misconception Trap Card (Spot the real-world ML bug) */}
            <div className="mx-auto max-w-3xl">
              <MisconceptionTrapCard
                sandboxKind={lesson.sandboxKind}
                onResult={(caught) => {
                  setCompanionMood(caught ? 'celebrating' : 'empathetic');
                  setCompanionMsg(
                    caught
                      ? 'Great catch—spotting real pipeline flaws protects production models.'
                      : 'Sneaky trap! Tap "Hear explanation" if you want a quick spoken recap.',
                  );
                }}
              />
            </div>

            {/* Optional 15-Second "Explain It Back" Voice Check */}
            <div className="mx-auto max-w-3xl">
              {showExplainMic ? (
                <ExplainItBackCheck
                  lesson={lesson}
                  onComplete={() => {
                    onCompleteStage('reinforce');
                    setShowExplainMic(false);
                    setCompanionMood('celebrating');
                  }}
                  onSkip={() => setShowExplainMic(false)}
                />
              ) : (
                <div className="studio-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                  <div className="flex items-center gap-2.5 text-xs">
                    <Mic className="h-4 w-4 shrink-0" style={{ color: 'var(--fg-muted)' }} />
                    <div>
                      <div className="font-semibold">Optional 15-Second &ldquo;Explain It Back&rdquo; Mic Check</div>
                      <div style={{ color: 'var(--fg-muted)' }}>
                        Speak a quick summary and self-check against 3 key intuition points.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExplainMic(true)}
                    className="studio-btn-secondary min-h-[42px] rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Try 15s Voice Check
                  </button>
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Open Previous / Next Lesson Bar */}
      <footer
        className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
        style={{ borderColor: 'var(--border)' }}
      >
        {prevLesson ? (
          <button
            type="button"
            onClick={() => onNavigateLesson(prevLesson.id, 'intuition')}
            className="studio-btn-secondary inline-flex min-h-[48px] max-w-xs items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] uppercase opacity-70">Previous · #{prevLesson.orderIndex}</div>
              <div className="truncate font-semibold">{prevLesson.title}</div>
            </div>
          </button>
        ) : (
          <span className="text-xs" style={{ color: 'var(--fg-faint)' }}>
            Lesson #1 · Start of Curriculum
          </span>
        )}

        {nextLesson ? (
          <button
            type="button"
            onClick={() => onNavigateLesson(nextLesson.id, 'intuition')}
            className="studio-btn-secondary inline-flex min-h-[48px] max-w-xs items-center gap-2 rounded-xl px-3.5 py-2.5 text-right text-xs"
          >
            <div className="min-w-0">
              <div className="text-[10px] uppercase opacity-70">Skip / Next · #{nextLesson.orderIndex}</div>
              <div className="truncate font-semibold">{nextLesson.title}</div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </button>
        ) : (
          <span className="text-xs" style={{ color: 'var(--fg-faint)' }}>
            Final Lesson (#{lesson.orderIndex})
          </span>
        )}
      </footer>

      {/* Aria's "Show the Math" KaTeX Overlay */}
      <AriaMathOverlay
        open={mathOverlayOpen}
        lesson={lesson}
        onClose={() => setMathOverlayOpen(false)}
      />

      {/* Entropy's "60-Sec Rescue" 3-Card Lightning Review */}
      <EntropyRescueModal
        open={rescueOpen}
        lesson={lesson}
        lessonMap={lessonMap}
        adaptiveStore={adaptiveStore}
        onRateFlashcard={onRateFlashcard}
        onClose={() => setRescueOpen(false)}
      />
    </div>
  );
}
