import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  RotateCcw,
  SkipForward,
  Terminal,
  XCircle,
} from 'lucide-react';
import type { PythonLessonLab, PythonQuizQuestion } from '../../types/lesson';
import type { ReviewQuality } from '../../lib/adaptiveEngine';

interface PythonOptionalStageProps {
  lab: PythonLessonLab;
  onRecordCodeQuiz: (question: PythonQuizQuestion, quality: ReviewQuality) => void;
  onSkipToFlashcards: () => void;
  onBackToExplore: () => void;
}

const PY_KEYWORDS = new Set([
  'import',
  'from',
  'as',
  'def',
  'return',
  'for',
  'in',
  'if',
  'else',
  'elif',
  'lambda',
  'range',
  'print',
  'round',
  'float',
  'int',
  'True',
  'False',
  'None',
]);

/** Lightweight monochrome-first Python syntax highlighter adapting cleanly to Pitch Black & Pure White */
function HighlightedPythonCode({ code }: { code: string }) {
  const lines = code.split('\n');
  return (
    <pre
      className="overflow-x-auto rounded-xl border p-4 font-mono text-xs leading-relaxed sm:text-[13px]"
      style={{
        borderColor: 'var(--border)',
        backgroundColor: 'var(--code-bg)',
        color: 'var(--fg)',
      }}
    >
      <code>
        {lines.map((line, lineIdx) => {
          const commentIdx = line.indexOf('#');
          const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
          const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

          // Split codePart into strings, numbers, words, and punctuation
          const tokens = codePart.split(
            /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g,
          );

          return (
            <div key={lineIdx} className="flex">
              <span
                className="mr-4 inline-block w-5 shrink-0 select-none text-right text-[11px]"
                style={{ color: 'var(--fg-faint)' }}
              >
                {lineIdx + 1}
              </span>
              <span className="whitespace-pre">
                {tokens.map((tok, tIdx) => {
                  if (!tok) return null;
                  if (tok.startsWith('"') || tok.startsWith("'")) {
                    return (
                      <span key={tIdx} style={{ color: 'var(--code-string)' }}>
                        {tok}
                      </span>
                    );
                  }
                  if (/^\d/.test(tok)) {
                    return (
                      <span key={tIdx} style={{ color: 'var(--code-number)' }}>
                        {tok}
                      </span>
                    );
                  }
                  if (PY_KEYWORDS.has(tok)) {
                    return (
                      <span key={tIdx} style={{ color: 'var(--code-keyword)', fontWeight: 600 }}>
                        {tok}
                      </span>
                    );
                  }
                  return <span key={tIdx}>{tok}</span>;
                })}
                {commentPart && (
                  <span style={{ color: 'var(--code-comment)', fontStyle: 'italic' }}>
                    {commentPart}
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </code>
    </pre>
  );
}

const KIND_LABELS: Record<PythonQuizQuestion['kind'], string> = {
  'spot-bug': 'Spot the Bug',
  'predict-output': 'Predict the Output',
  'complete-expression': 'Complete the Expression',
};

export function PythonOptionalStage({
  lab,
  onRecordCodeQuiz,
  onSkipToFlashcards,
  onBackToExplore,
}: PythonOptionalStageProps) {
  const [copied, setCopied] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [quizSkipped, setQuizSkipped] = useState(false);

  const q = lab.quiz[quizIndex];
  const answered = selectedIdx !== null;
  const isCorrect = answered && q && selectedIdx === q.correctIndex;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(lab.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const handleSelectOption = (optIdx: number) => {
    if (!q || answered) return;
    setSelectedIdx(optIdx);
    const right = optIdx === q.correctIndex;
    // Quietly log miss or mastery in the adaptive engine without ever blocking progression
    onRecordCodeQuiz(q, right ? 4 : 1);
  };

  const handleTryAgain = () => {
    setSelectedIdx(null);
  };

  const handleAdvanceQuiz = () => {
    setSelectedIdx(null);
    if (quizIndex + 1 < lab.quiz.length) {
      setQuizIndex((i) => i + 1);
    } else {
      onSkipToFlashcards();
    }
  };

  return (
    <div className="space-y-5">
      {/* Reinvented Python Example Card */}
      <div className="studio-card space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--fg-muted)' }}
              >
                <Code2 className="h-3 w-3" />
                Optional Python Lab · {lab.libraryBadge}
              </span>
            </div>
            <h2 className="mt-2 text-xl font-semibold sm:text-2xl">{lab.title}</h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
              {lab.intuitionBridge}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" style={{ color: 'var(--ok)' }} />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Python
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onSkipToFlashcards}
              className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium"
            >
              Skip Python
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <HighlightedPythonCode code={lab.code} />

        {/* Expected Output */}
        <div
          className="rounded-xl border p-3.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
        >
          <div
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase"
            style={{ color: 'var(--fg-faint)' }}
          >
            <Terminal className="h-3.5 w-3.5" />
            Expected Output
          </div>
          <pre className="overflow-x-auto font-mono text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
            {lab.expectedOutput}
          </pre>
        </div>

        {/* Why It Matches the Geometry */}
        <ul className="space-y-1.5 border-t pt-3.5 text-xs leading-relaxed sm:text-sm" style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}>
          {lab.whyItWorks.map((point, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: 'var(--fg)' }} />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Skippable Practical Coding Quiz */}
      {q && !quizSkipped && (
        <div className="studio-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span
                className="rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase"
                style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
              >
                Optional Coding Check · {KIND_LABELS[q.kind]}
              </span>
              <h3 className="mt-2 text-lg font-semibold">{q.title}</h3>
            </div>

            <button
              type="button"
              onClick={() => setQuizSkipped(true)}
              className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              Skip coding quiz
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>

          <HighlightedPythonCode code={q.codeSnippet} />

          <p className="text-sm font-semibold sm:text-base">{q.question}</p>

          <div className="space-y-2.5">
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
                  onClick={() => handleSelectOption(optIdx)}
                  className="flex min-h-[52px] w-full items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition active:scale-[0.99]"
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
                className="rounded-xl border p-4"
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
                  <div className="flex-1 space-y-1.5">
                    <p className="text-sm font-semibold">
                      {isCorrect
                        ? 'Spot on — code intuition locked in.'
                        : 'Not quite — noted gently for later review, and you can move on anytime.'}
                    </p>
                    {!isCorrect && q.wrongOptionExplanations?.[String(selectedIdx)] && (
                      <p className="text-sm font-medium" style={{ color: 'var(--fg)' }}>
                        Why that option fails: {q.wrongOptionExplanations[String(selectedIdx)]}
                      </p>
                    )}
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                      {q.explanation}
                    </p>
                  </div>
                </div>

                {/* Non-blocking actions: Try again + Continue anyway */}
                <div
                  className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t pt-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {!isCorrect ? (
                    <button
                      type="button"
                      onClick={handleTryAgain}
                      className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Try again
                    </button>
                  ) : (
                    <span className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                      Saved locally
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleAdvanceQuiz}
                    className="studio-btn-primary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    {isCorrect ? 'Continue to Flashcards' : 'Continue anyway'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Bottom Stage Navigation */}
      <div className="flex flex-wrap justify-between gap-3">
        <button
          type="button"
          onClick={onBackToExplore}
          className="studio-btn-secondary inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
        >
          Back to Sandbox
        </button>
        <button
          type="button"
          onClick={onSkipToFlashcards}
          className="studio-btn-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold"
        >
          Next: Flashcards
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
