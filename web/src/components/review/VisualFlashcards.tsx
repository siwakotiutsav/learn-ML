import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Eye, RotateCw, Sparkles } from 'lucide-react';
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
            stroke="#00F0FF"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <line x1="48" y1="22" x2="108" y2="68" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="78" cy="45" r="7" fill="#00F0FF" />
          <path d="M 88 52 L 118 65" stroke="#10B981" strokeWidth="2.5" />
          <text x="148" y="84" fill="#94A3B8" fontSize="10">−∇L points downhill</text>
        </svg>
      );
    case 'step-size-bounce':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <path d="M 18 16 Q 130 108 242 16" fill="none" stroke="#8B5CF6" strokeWidth="2.8" />
          <path
            d="M 54 34 L 100 62 L 122 70 L 130 72"
            fill="none"
            stroke="#10B981"
            strokeWidth="2.4"
            strokeDasharray="4 2"
          />
          <circle cx="54" cy="34" r="4.5" fill="#00F0FF" />
          <circle cx="100" cy="62" r="4.5" fill="#00F0FF" />
          <circle cx="130" cy="72" r="5.5" fill="#10B981" />
          <text x="144" y="42" fill="#6EE7B7" fontSize="10">Smaller slope → softer steps</text>
        </svg>
      );
    case 'u-curve-complexity':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <path d="M 24 20 Q 100 72 236 80" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
          <path d="M 24 80 Q 156 72 236 18" fill="none" stroke="#8B5CF6" strokeWidth="2.2" />
          <path d="M 24 24 Q 128 90 236 22" fill="none" stroke="#00F0FF" strokeWidth="3" />
          <circle cx="130" cy="56" r="5.5" fill="#10B981" />
          <text x="26" y="16" fill="#FBBF24" fontSize="9.5">Bias²</text>
          <text x="194" y="16" fill="#C4B5FD" fontSize="9.5">Variance</text>
          <text x="98" y="88" fill="#34D399" fontSize="9.5">Sweet Spot</text>
        </svg>
      );
    case 'archery-quadrant':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <circle cx="130" cy="48" r="38" fill="none" stroke="rgba(148,163,184,0.3)" />
          <circle cx="130" cy="48" r="24" fill="none" stroke="rgba(0,240,255,0.35)" />
          <circle cx="130" cy="48" r="9" fill="rgba(16,185,129,0.3)" stroke="#10B981" />
          <circle cx="126" cy="45" r="3.2" fill="#00F0FF" />
          <circle cx="134" cy="50" r="3.2" fill="#00F0FF" />
          <circle cx="129" cy="52" r="3.2" fill="#00F0FF" />
          <text x="176" y="51" fill="#94A3B8" fontSize="10">Noise floor σ²</text>
        </svg>
      );
    case 'spotlight-qkv':
      return (
        <svg viewBox="0 0 260 96" className="h-24 w-full max-w-[260px]">
          <rect x="20" y="34" width="44" height="28" rx="7" fill="rgba(0,240,255,0.2)" stroke="#00F0FF" />
          <text x="42" y="52" textAnchor="middle" fill="#00F0FF" fontSize="11" fontWeight="700">Q</text>
          <line x1="66" y1="48" x2="108" y2="26" stroke="#00F0FF" strokeWidth="3.5" />
          <line x1="66" y1="48" x2="108" y2="70" stroke="#8B5CF6" strokeWidth="1.4" opacity="0.55" />
          <rect x="110" y="12" width="44" height="28" rx="7" fill="rgba(16,185,129,0.22)" stroke="#10B981" />
          <text x="132" y="30" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontWeight="700">K₁</text>
          <rect x="110" y="56" width="44" height="28" rx="7" fill="rgba(139,92,246,0.16)" stroke="#8B5CF6" />
          <text x="132" y="74" textAnchor="middle" fill="#C4B5FD" fontSize="11" fontWeight="700">K₂</text>
          <line x1="156" y1="26" x2="196" y2="48" stroke="#10B981" strokeWidth="3" />
          <rect x="198" y="34" width="44" height="28" rx="7" fill="rgba(245,158,11,0.2)" stroke="#F59E0B" />
          <text x="220" y="52" textAnchor="middle" fill="#FCD34D" fontSize="11" fontWeight="700">Σ αV</text>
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
                rx="6"
                fill={i === 1 ? '#00F0FF' : '#8B5CF6'}
                opacity={i === 1 ? 0.92 : 0.45}
              />
              <text
                x={51 + i * 52}
                y="90"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="9.5"
              >
                {Math.round(h * 100)}%
              </text>
            </g>
          ))}
        </svg>
      );
  }
}

const RATINGS: { quality: ReviewQuality; label: string; colorClass: string }[] = [
  { quality: 1, label: 'Again', colorClass: 'border-rose-500/40 bg-rose-500/12 text-rose-200 hover:bg-rose-500/22' },
  { quality: 3, label: 'Hard', colorClass: 'border-amber-400/40 bg-amber-500/12 text-amber-200 hover:bg-amber-500/22' },
  { quality: 4, label: 'Good', colorClass: 'border-cyan-400/40 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/22' },
  { quality: 5, label: 'Easy', colorClass: 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/22' },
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
      <div className="glass-panel flex flex-col items-center rounded-2xl p-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-xl font-bold text-white">Active Recall Complete</h3>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Your SM-2 memory intervals have been scheduled locally. Next, test your geometric intuition on real physical scenarios.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setFlipped(false);
              setFinished(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <RotateCw className="h-4 w-4" />
            Review Cards Again
          </button>
          <button
            type="button"
            onClick={onCompleteStage}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 hover:brightness-110"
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
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-medium text-cyan-300">
          <Sparkles className="h-3.5 w-3.5" />
          Visual Flashcard {index + 1} of {flashcards.length}
        </span>
        {existingState ? (
          <span>
            SM-2 Ease <strong className="text-slate-200">{existingState.easeFactor.toFixed(2)}</strong> • Rep #{existingState.repetitions}
          </span>
        ) : (
          <span>New concept card</span>
        )}
      </div>

      {/* 3D Flip Card Stage */}
      <div className="perspective-1200">
        <AnimatePresence mode="wait">
          <motion.div
            key={card.id}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.25 }}
            onClick={() => !flipped && setFlipped(true)}
            className="relative min-h-[330px] cursor-pointer"
          >
            <motion.div
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="preserve-3d relative min-h-[330px] w-full"
            >
              {/* FRONT SIDE: Intuition Prompt */}
              <div className="glass-panel backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl p-6 sm:p-8">
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 font-semibold text-violet-200">
                    Intuition Check
                  </span>
                  <span className="text-slate-500">Tap card to reveal</span>
                </div>

                <div className="my-auto py-6 text-center">
                  <h3 className="text-xl leading-snug font-bold text-white sm:text-2xl">
                    {card.frontQuestion}
                  </h3>
                  <p className="mx-auto mt-4 max-w-lg text-sm text-slate-400">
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
                    className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-5 py-2.5 text-sm font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal Visual Intuition
                  </button>
                </div>
              </div>

              {/* BACK SIDE: Visual Diagram + Equation + Takeaway */}
              <div
                className="glass-panel backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border-cyan-400/30 p-6 sm:p-7"
                style={{ transform: 'rotateY(180deg)' }}
              >
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="flex w-full items-center justify-center rounded-xl border border-slate-800/80 bg-[#070B14]/85 py-2">
                    <FlashcardDiagram type={card.diagramType} />
                  </div>

                  {card.equationLatex && (
                    <div className="rounded-lg border border-violet-400/25 bg-violet-500/10 px-4 py-1.5">
                      <MathFormula latex={card.equationLatex} />
                    </div>
                  )}

                  <p className="text-sm leading-relaxed font-medium text-slate-100 sm:text-base">
                    {card.backTakeaway}
                  </p>
                  <p className="text-xs italic text-cyan-300/90">
                    Analogy: {card.analogyCue}
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-800 pt-4">
                  <p className="mb-2.5 text-center text-xs font-medium text-slate-400">
                    How effortlessly did the intuition click? (SM-2 Scheduling)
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
                          className={`flex flex-col items-center rounded-xl border px-3 py-2 text-xs font-semibold transition ${r.colorClass}`}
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
