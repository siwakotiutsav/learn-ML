import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Eye, RotateCw } from 'lucide-react';
import type { VisualFlashcard } from '../../types/lesson';
import {
  computeSm2Next,
  formatIntervalLabel,
  type ReviewQuality,
  type SrsStore,
} from '../../lib/srs';
import { MathFormula } from '../ui/MathFormula';

interface VisualFlashcardsProps {
  flashcards: VisualFlashcard[];
  srsStore: SrsStore;
  onRateCard: (card: VisualFlashcard, quality: ReviewQuality) => void;
  onCompleteStage: () => void;
}

function FlashcardDiagram({ type }: { type: VisualFlashcard['diagramType'] }) {
  switch (type) {
    case 'valley-slope':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <path
            d="M 16 18 Q 130 110 244 18"
            fill="none"
            stroke="var(--series-primary)"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <line x1="48" y1="22" x2="108" y2="68" stroke="var(--warn)" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="78" cy="45" r="6.5" fill="var(--accent)" stroke="var(--bg)" strokeWidth="2" />
          <path d="M 88 52 L 118 65" stroke="var(--accent-blue)" strokeWidth="2.4" />
          <text x="148" y="84" fill="var(--fg-muted)" fontSize="10">−∇L points downhill</text>
        </svg>
      );
    case 'step-size-bounce':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <path d="M 18 16 Q 130 108 242 16" fill="none" stroke="var(--series-primary)" strokeWidth="2.4" />
          <path
            d="M 54 34 L 100 62 L 122 70 L 130 72"
            fill="none"
            stroke="var(--accent-blue)"
            strokeWidth="2.2"
            strokeDasharray="4 2"
          />
          <circle cx="54" cy="34" r="4" fill="var(--fg)" />
          <circle cx="100" cy="62" r="4" fill="var(--fg)" />
          <circle cx="130" cy="72" r="5" fill="var(--ok)" />
          <text x="142" y="42" fill="var(--fg-muted)" fontSize="10">Smaller slope → softer steps</text>
        </svg>
      );
    case 'u-curve-complexity':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <path d="M 24 20 Q 100 72 236 80" fill="none" stroke="var(--warn)" strokeWidth="2" />
          <path d="M 24 80 Q 156 72 236 18" fill="none" stroke="var(--danger)" strokeWidth="2" />
          <path d="M 24 24 Q 128 90 236 22" fill="none" stroke="var(--series-primary)" strokeWidth="2.6" />
          <circle cx="130" cy="56" r="5" fill="var(--ok)" />
          <text x="26" y="16" fill="var(--warn)" fontSize="9.5">Bias²</text>
          <text x="194" y="16" fill="var(--danger)" fontSize="9.5">Variance</text>
          <text x="98" y="88" fill="var(--ok)" fontSize="9.5">Sweet Spot</text>
        </svg>
      );
    case 'archery-quadrant':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <circle cx="130" cy="48" r="38" fill="none" stroke="var(--series-grid)" strokeWidth="1.2" />
          <circle cx="130" cy="48" r="24" fill="none" stroke="var(--series-axis)" strokeWidth="1.2" />
          <circle cx="130" cy="48" r="9" fill="var(--ok-soft)" stroke="var(--ok)" />
          <circle cx="126" cy="45" r="3" fill="var(--fg)" />
          <circle cx="134" cy="50" r="3" fill="var(--fg)" />
          <circle cx="129" cy="52" r="3" fill="var(--fg)" />
          <text x="176" y="51" fill="var(--fg-muted)" fontSize="10">Noise floor σ²</text>
        </svg>
      );
    case 'spotlight-qkv':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <rect x="20" y="34" width="44" height="28" rx="7" fill="var(--accent)" />
          <text x="42" y="52" textAnchor="middle" fill="var(--accent-fg)" fontSize="11" fontWeight="700">Q</text>
          <line x1="66" y1="48" x2="108" y2="26" stroke="var(--accent-blue)" strokeWidth="3" />
          <line x1="66" y1="48" x2="108" y2="70" stroke="var(--series-secondary)" strokeWidth="1.4" opacity="0.5" />
          <rect x="110" y="12" width="44" height="28" rx="7" fill="var(--accent-blue-soft)" stroke="var(--accent-blue)" />
          <text x="132" y="30" textAnchor="middle" fill="var(--accent-blue)" fontSize="11" fontWeight="700">K₁</text>
          <rect x="110" y="56" width="44" height="28" rx="7" fill="var(--surface)" stroke="var(--border-strong)" />
          <text x="132" y="74" textAnchor="middle" fill="var(--fg-muted)" fontSize="11" fontWeight="700">K₂</text>
          <line x1="156" y1="26" x2="196" y2="48" stroke="var(--accent-blue)" strokeWidth="2.5" />
          <rect x="198" y="34" width="44" height="28" rx="7" fill="var(--surface-elevated)" stroke="var(--border-strong)" />
          <text x="220" y="52" textAnchor="middle" fill="var(--fg)" fontSize="11" fontWeight="700">Σ αV</text>
        </svg>
      );
    case 'softmax-temperature':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          {[0.12, 0.72, 0.09, 0.07].map((h, i) => (
            <g key={i}>
              <rect
                x={36 + i * 52}
                y={76 - h * 62}
                width="30"
                height={h * 62}
                rx="5"
                fill={i === 1 ? 'var(--accent-blue)' : 'var(--series-secondary)'}
                opacity={i === 1 ? 0.92 : 0.4}
              />
              <text x={51 + i * 52} y="90" textAnchor="middle" fill="var(--fg-muted)" fontSize="9.5">
                {Math.round(h * 100)}%
              </text>
            </g>
          ))}
        </svg>
      );
  }
}

const RATINGS: { quality: ReviewQuality; label: string; tone: string }[] = [
  { quality: 1, label: 'Again', tone: 'var(--danger)' },
  { quality: 3, label: 'Hard', tone: 'var(--warn)' },
  { quality: 4, label: 'Good', tone: 'var(--accent-blue)' },
  { quality: 5, label: 'Easy', tone: 'var(--ok)' },
];

export function VisualFlashcards({
  flashcards,
  srsStore,
  onRateCard,
  onCompleteStage,
}: VisualFlashcardsProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [finished, setFinished] = useState(false);

  const card = flashcards[index];
  if (!card || finished) {
    return (
      <div className="studio-card flex flex-col items-center rounded-2xl p-8 text-center">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full border"
          style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
        >
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-2xl font-semibold">Active Recall Complete</h3>
        <p className="mt-2 max-w-md text-sm" style={{ color: 'var(--fg-muted)' }}>
          Your SM-2 review intervals are saved locally. Continue to test these concepts on physical scenarios.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setFlipped(false);
              setFinished(false);
            }}
            className="studio-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
          >
            <RotateCw className="h-4 w-4" />
            Review Cards Again
          </button>
          <button
            type="button"
            onClick={onCompleteStage}
            className="studio-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold"
          >
            Continue to Scenario Quiz
          </button>
        </div>
      </div>
    );
  }

  const existingState = srsStore.cards[card.id];

  const handleRate = (quality: ReviewQuality) => {
    onRateCard(card, quality);
    setFlipped(false);
    if (index + 1 < flashcards.length) {
      setIndex((i) => i + 1);
    } else {
      setFinished(true);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--fg-muted)' }}>
        <span className="font-semibold" style={{ color: 'var(--fg)' }}>
          Visual Flashcard {index + 1} of {flashcards.length}
        </span>
        {existingState ? (
          <span className="font-mono">
            Ease {existingState.easeFactor.toFixed(2)} · Rep #{existingState.repetitions}
          </span>
        ) : (
          <span>New concept card</span>
        )}
      </div>

      <div className="perspective-1200">
        <AnimatePresence mode="wait">
          <motion.div
            key={card.id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.22 }}
            onClick={() => !flipped && setFlipped(true)}
            className="relative min-h-[340px] cursor-pointer"
          >
            <motion.div
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="preserve-3d relative min-h-[340px] w-full"
            >
              {/* Front */}
              <div className="studio-card backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl p-6 sm:p-8">
                <div className="flex items-center justify-between text-xs">
                  <span
                    className="rounded-full border px-3 py-1 font-medium"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--fg-muted)' }}
                  >
                    Intuition Recall
                  </span>
                  <span style={{ color: 'var(--fg-faint)' }}>Tap card to flip</span>
                </div>

                <div className="my-auto py-6 text-center">
                  <h3 className="text-xl leading-snug font-semibold sm:text-2xl">
                    {card.frontQuestion}
                  </h3>
                  <p className="mx-auto mt-4 max-w-lg text-sm" style={{ color: 'var(--fg-muted)' }}>
                    {card.promptHint}
                  </p>
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFlipped(true);
                    }}
                    className="studio-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal Intuition
                  </button>
                </div>
              </div>

              {/* Back */}
              <div
                className="studio-card backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl p-6 sm:p-7"
                style={{ transform: 'rotateY(180deg)', borderColor: 'var(--border-strong)' }}
              >
                <div className="flex flex-col items-center gap-3 text-center">
                  <div
                    className="flex w-full items-center justify-center rounded-xl border py-2"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                  >
                    <FlashcardDiagram type={card.diagramType} />
                  </div>

                  {card.equationLatex && (
                    <div
                      className="rounded-lg border px-4 py-1.5"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
                    >
                      <MathFormula latex={card.equationLatex} />
                    </div>
                  )}

                  <p className="text-sm leading-relaxed font-medium sm:text-base">
                    {card.backTakeaway}
                  </p>
                  <p className="text-xs italic" style={{ color: 'var(--fg-muted)' }}>
                    Analogy: {card.analogyCue}
                  </p>
                </div>

                <div className="mt-4 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                  <p className="mb-2.5 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
                    Rate your recall (SM-2 Spaced Repetition)
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {RATINGS.map((r) => {
                      const preview = computeSm2Next(existingState, {
                        id: card.id,
                        lessonId: card.lessonId,
                        kind: 'flashcard',
                        quality: r.quality,
                      });
                      return (
                        <button
                          key={r.quality}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRate(r.quality);
                          }}
                          className="studio-btn-secondary flex min-h-[48px] flex-col items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold"
                          style={{ borderColor: r.tone, color: r.tone }}
                        >
                          <span>{r.label}</span>
                          <span className="mt-0.5 text-[10px] font-normal opacity-80">
                            {formatIntervalLabel(preview.intervalDays)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
