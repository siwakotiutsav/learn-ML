import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Headphones,
  RotateCcw,
  SkipForward,
  XCircle,
} from 'lucide-react';
import type { LessonId, ScenarioQuizQuestion } from '../../types/lesson';
import {
  formatIntervalLabel,
  selectAdaptiveQuestions,
  type AdaptiveAttemptResult,
  type AdaptiveStore,
  type ReviewQuality,
} from '../../lib/adaptiveEngine';
import { MathFormula } from '../ui/MathFormula';

interface ScenarioQuizProps {
  lessonId: LessonId;
  questions: ScenarioQuizQuestion[];
  adaptiveStore: AdaptiveStore;
  onRecordAnswer: (
    question: ScenarioQuizQuestion,
    quality: ReviewQuality,
    responseMs: number,
  ) => AdaptiveAttemptResult;
  onSmartReplay: (question: ScenarioQuizQuestion) => void;
  onOpenPrerequisite?: (prereqId: LessonId) => void;
  onFinishLesson: () => void;
}

export function ScenarioQuiz({
  lessonId,
  questions,
  adaptiveStore,
  onRecordAnswer,
  onSmartReplay,
  onOpenPrerequisite,
  onFinishLesson,
}: ScenarioQuizProps) {
  const orderedQuestions = useMemo(
    () => selectAdaptiveQuestions(questions, adaptiveStore.concepts[lessonId]),
    // Keep stable queue for this quiz session until lesson changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lessonId, questions],
  );

  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [lastAttempt, setLastAttempt] = useState<AdaptiveAttemptResult | null>(null);
  const [completed, setCompleted] = useState(false);

  const questionStartRef = useRef<number>(performance.now());

  useEffect(() => {
    setIndex(0);
    setSelectedIdx(null);
    setScore(0);
    setLastAttempt(null);
    setCompleted(false);
    questionStartRef.current = performance.now();
  }, [orderedQuestions]);

  useEffect(() => {
    questionStartRef.current = performance.now();
  }, [index]);

  const q = orderedQuestions[index];

  if (!q || completed) {
    const pct = Math.round((score / Math.max(1, orderedQuestions.length)) * 100);
    return (
      <div className="studio-card mx-auto flex max-w-2xl flex-col items-center rounded-2xl p-8 text-center">
        <div
          className="flex h-14 w-14 items-center justify-center rounded-full border"
          style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
        >
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-2xl font-semibold">
          Scenarios Complete ({pct}%)
        </h3>
        <p className="mt-2 max-w-md text-sm" style={{ color: 'var(--fg-muted)' }}>
          You answered {score} of {orderedQuestions.length} scenarios accurately. Any missed concepts are quietly scheduled in your adaptive queue for gentle reinforcement later.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setSelectedIdx(null);
              setScore(0);
              setLastAttempt(null);
              setCompleted(false);
            }}
            className="studio-btn-secondary inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-medium"
          >
            <RotateCcw className="h-4 w-4" />
            Practice Again
          </button>
          <button
            type="button"
            onClick={onFinishLesson}
            className="studio-btn-primary inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
          >
            Continue to Next Lesson
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const answered = selectedIdx !== null;
  const isCorrect = answered && selectedIdx === q.correctIndex;
  const cardState = adaptiveStore.cards[q.id];

  const wrongSpecificExplanation =
    answered && !isCorrect && q.wrongOptionExplanations
      ? q.wrongOptionExplanations[String(selectedIdx)]
      : undefined;

  const handleChoose = (optIdx: number) => {
    if (answered) return;
    const responseMs = Math.max(400, Math.round(performance.now() - questionStartRef.current));
    setSelectedIdx(optIdx);
    const right = optIdx === q.correctIndex;
    if (right) setScore((s) => s + 1);

    // Quietly log miss or fluency in the adaptive engine without ever blocking progression
    const quality: ReviewQuality = right ? (responseMs <= 7000 ? 5 : 4) : 1;
    const result = onRecordAnswer(q, quality, responseMs);
    setLastAttempt(result);
  };

  const handleTryAgain = () => {
    setSelectedIdx(null);
    setLastAttempt(null);
    questionStartRef.current = performance.now();
  };

  const handleNext = () => {
    setSelectedIdx(null);
    setLastAttempt(null);
    if (index + 1 < orderedQuestions.length) {
      setIndex((i) => i + 1);
    } else {
      setCompleted(true);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
        <div className="flex items-center gap-2">
          <span className="font-semibold" style={{ color: 'var(--fg)' }}>
            Scenario {index + 1} of {orderedQuestions.length}
          </span>
          <span
            className="rounded-full border px-2 py-0.5 text-[10.5px] font-medium capitalize"
            style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
          >
            {q.difficulty}
          </span>
          {cardState && (
            <span className="hidden font-mono sm:inline">
              · Next: {formatIntervalLabel(cardState.intervalDays)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleNext}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-3 py-1 text-xs font-medium transition hover:opacity-80"
          style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
        >
          Skip
          <SkipForward className="h-3.5 w-3.5" />
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${q.id}-${index}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="studio-card rounded-2xl p-5 sm:p-7"
        >
          <div
            className="rounded-xl border p-4 text-sm leading-relaxed"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--canvas-bg)',
              color: 'var(--fg)',
            }}
          >
            <span
              className="mb-1 block text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--fg-muted)' }}
            >
              Physical Scenario
            </span>
            {q.scenario}
          </div>

          <h3 className="mt-5 text-lg font-semibold sm:text-xl">{q.question}</h3>

          <div className="mt-4 space-y-2.5">
            {q.options.map((opt, optIdx) => {
              const isSelected = selectedIdx === optIdx;
              const isRightOpt = optIdx === q.correctIndex;

              let borderColor = 'var(--border)';
              let backgroundColor = 'var(--surface-elevated)';
              let color = 'var(--fg)';

              if (answered) {
                if (isRightOpt) {
                  borderColor = 'var(--ok)';
                  backgroundColor = 'var(--ok-soft)';
                } else if (isSelected) {
                  borderColor = 'var(--danger)';
                  backgroundColor = 'var(--danger-soft)';
                } else {
                  color = 'var(--fg-faint)';
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChoose(optIdx)}
                  className="flex min-h-[54px] w-full items-start gap-3 rounded-xl border p-4 text-left text-sm transition active:scale-[0.99]"
                  style={{ borderColor, backgroundColor, color }}
                >
                  <span
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    {String.fromCharCode(65 + optIdx)}
                  </span>
                  <span className="leading-relaxed">{opt}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence>
            {answered && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-5 rounded-xl border p-4"
                style={{
                  borderColor: isCorrect ? 'var(--ok)' : 'var(--warn)',
                  backgroundColor: isCorrect ? 'var(--ok-soft)' : 'var(--warn-soft)',
                }}
              >
                <div className="flex items-start gap-3">
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--ok)' }} />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--warn)' }} />
                  )}
                  <div className="flex-1 space-y-2">
                    <p className="text-sm font-semibold">
                      {isCorrect
                        ? `Accurate (${lastAttempt?.latencyBand ?? 'steady'} recall) — mastery & stability updated.`
                        : 'Not quite — logged quietly for later review, and you are free to continue right now.'}
                    </p>

                    {wrongSpecificExplanation && (
                      <p className="text-sm leading-relaxed font-medium" style={{ color: 'var(--fg)' }}>
                        Why that option fails: {wrongSpecificExplanation}
                      </p>
                    )}

                    <p className="text-sm leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                      {q.explanation}
                    </p>

                    {q.equationLatex && (
                      <div
                        className="inline-block max-w-full overflow-x-auto rounded-lg border px-3 py-1.5"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--surface-elevated)',
                        }}
                      >
                        <MathFormula latex={q.equationLatex} />
                      </div>
                    )}

                    {/* Gentle recommended refresh chips (never locking) */}
                    {!isCorrect && lastAttempt && lastAttempt.propagatedPrerequisites.length > 0 && (
                      <div
                        className="mt-2 rounded-lg border px-3 py-2 text-xs"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--surface)',
                        }}
                      >
                        <div className="font-semibold" style={{ color: 'var(--fg)' }}>
                          Recommended refresher queued in your adaptive feed:
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {lastAttempt.propagatedPrerequisites.map((p) => (
                            <button
                              key={p.lessonId}
                              type="button"
                              onClick={() => onOpenPrerequisite?.(p.lessonId)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-80"
                              style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
                            >
                              {p.title}
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Non-blocking feedback bar: Replay + Try again + Continue anyway */}
                <div
                  className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t pt-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {!isCorrect && (
                      <>
                        <button
                          type="button"
                          onClick={handleTryAgain}
                          className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Try again
                        </button>
                        <button
                          type="button"
                          onClick={() => onSmartReplay(q)}
                          className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                          style={{ borderColor: 'var(--warn)', color: 'var(--fg)' }}
                        >
                          <Headphones className="h-4 w-4" style={{ color: 'var(--warn)' }} />
                          Replay audio · {q.replayLabel}
                        </button>
                      </>
                    )}
                    {isCorrect && (
                      <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                        Adaptive mastery: {Math.round((lastAttempt?.updatedConcept.masteryScore ?? 0) * 100)}%
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="studio-btn-primary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    {!isCorrect
                      ? 'Continue anyway'
                      : index + 1 < orderedQuestions.length
                        ? 'Next Scenario'
                        : 'Finish Lesson'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
