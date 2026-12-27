import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { ScenarioQuizQuestion } from '../../types/lesson';
import {
  formatIntervalLabel,
  type ReviewQuality,
  type SrsStore,
} from '../../lib/srs';
import { MathFormula } from '../ui/MathFormula';

interface ScenarioQuizProps {
  questions: ScenarioQuizQuestion[];
  srsStore: SrsStore;
  onRecordAnswer: (question: ScenarioQuizQuestion, quality: ReviewQuality) => void;
  onSmartReplay: (question: ScenarioQuizQuestion) => void;
  onFinishLesson: () => void;
}

export function ScenarioQuiz({
  questions,
  srsStore,
  onRecordAnswer,
  onSmartReplay,
  onFinishLesson,
}: ScenarioQuizProps) {
  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);

  const q = questions[index];

  if (!q || completed) {
    const pct = Math.round((score / Math.max(1, questions.length)) * 100);
    return (
      <div className="glass-panel flex flex-col items-center rounded-2xl p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-2xl font-bold text-white">
          Intuition Reinforced ({pct}%)
        </h3>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          You solved {score} of {questions.length} physical scenarios. Every missed concept has been queued sooner in your local SM-2 review schedule.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setSelectedIdx(null);
              setScore(0);
              setCompleted(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
            Retry Scenarios
          </button>
          <button
            type="button"
            onClick={onFinishLesson}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#10B981] to-[#00F0FF] px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110"
          >
            Return to Review Dashboard
          </button>
        </div>
      </div>
    );
  }

  const answered = selectedIdx !== null;
  const isCorrect = answered && selectedIdx === q.correctIndex;
  const cardState = srsStore.cards[q.id];

  const handleChoose = (optIdx: number) => {
    if (answered) return;
    setSelectedIdx(optIdx);
    const right = optIdx === q.correctIndex;
    if (right) setScore((s) => s + 1);
    onRecordAnswer(q, right ? 4 : 1);
  };

  const handleNext = () => {
    setSelectedIdx(null);
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
    } else {
      setCompleted(true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="font-semibold text-cyan-300">
          Physical Scenario {index + 1} of {questions.length}
        </span>
        {cardState && (
          <span>
            Next Review: <strong className="text-slate-200">{formatIntervalLabel(cardState.intervalDays)}</strong>
          </span>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="glass-panel rounded-2xl p-6 sm:p-7"
        >
          {/* Physical Scenario Context */}
          <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/8 p-4 text-sm leading-relaxed text-slate-200">
            <span className="mb-1 block text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
              Scenario
            </span>
            {q.scenario}
          </div>

          <h3 className="mt-5 text-lg font-bold text-white sm:text-xl">
            {q.question}
          </h3>

          {/* Conceptual Options */}
          <div className="mt-5 space-y-2.5">
            {q.options.map((opt, optIdx) => {
              const isSelected = selectedIdx === optIdx;
              const isRightOpt = optIdx === q.correctIndex;

              let style =
                'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-cyan-400/40 hover:bg-slate-900/90';
              if (answered) {
                if (isRightOpt) {
                  style =
                    'border-emerald-400/60 bg-emerald-500/14 text-emerald-100';
                } else if (isSelected) {
                  style = 'border-rose-400/60 bg-rose-500/14 text-rose-100';
                } else {
                  style = 'border-slate-800/70 bg-slate-950/40 text-slate-500';
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChoose(optIdx)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left text-sm transition ${style}`}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-current/25 text-xs font-bold">
                    {String.fromCharCode(65 + optIdx)}
                  </span>
                  <span className="leading-relaxed">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Feedback + Smart Replay when Wrong */}
          <AnimatePresence>
            {answered && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mt-5 rounded-xl border p-4 ${
                  isCorrect
                    ? 'border-emerald-400/40 bg-emerald-500/10'
                    : 'border-amber-400/40 bg-amber-500/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  )}
                  <div className="flex-1 space-y-2">
                    <p
                      className={`text-sm font-semibold ${
                        isCorrect ? 'text-emerald-200' : 'text-amber-200'
                      }`}
                    >
                      {isCorrect
                        ? 'Exact geometric intuition — scheduled further out in SM-2.'
                        : 'Not quite — SM-2 scheduled this concept to return sooner.'}
                    </p>
                    <p className="text-sm leading-relaxed text-slate-200">
                      {q.explanation}
                    </p>
                    {q.equationLatex && (
                      <div className="inline-block rounded-lg border border-slate-700/70 bg-slate-950/70 px-3 py-1.5">
                        <MathFormula latex={q.equationLatex} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                  {!isCorrect ? (
                    <button
                      type="button"
                      onClick={() => onSmartReplay(q)}
                      className="inline-flex items-center gap-2 rounded-xl border border-amber-300/50 bg-amber-400/20 px-4 py-2 text-xs font-semibold text-amber-100 shadow-lg shadow-amber-500/10 transition hover:bg-amber-400/30"
                    >
                      <Headphones className="h-4 w-4 text-amber-300" />
                      Replay exact explanation • {q.replayLabel}
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-300/85">
                      Mastery strengthened in localStorage
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] px-4 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                  >
                    {index + 1 < questions.length ? 'Next Scenario' : 'Finish Lesson'}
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
