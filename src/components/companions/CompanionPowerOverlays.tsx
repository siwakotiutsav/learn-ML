import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Eye,
  Lightbulb,
  Sigma,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import type { Lesson, LessonSummary, SandboxKind, VisualFlashcard } from '../../types/lesson';
import { isCardDue, type AdaptiveStore, type ReviewQuality } from '../../lib/adaptiveEngine';
import { MathFormula } from '../ui/MathFormula';
import { CompanionFigure } from './CompanionFigure';

/* ------------------------------------------------------------------
 * Plain-language everyday analogies for Bram's "Simpler Analogy" power
 * ------------------------------------------------------------------ */
export function getEverydayAnalogy(lesson: Lesson): {
  headline: string;
  body: string;
  takeaway: string;
} {
  const byKind: Record<SandboxKind, { headline: string; body: string; takeaway: string }> = {
    'gradient-descent': {
      headline: 'Walking downhill in thick fog',
      body: 'Imagine standing on a misty hillside with no map. You feel which way the ground tilts under your boots and take one careful step downhill. Take tiny steps and sunset catches you; leap blindly and you bounce straight up the opposite cliff.',
      takeaway: 'Slope tells you direction; learning rate tells you stride length.',
    },
    'bias-variance': {
      headline: 'Memorizing practice tests vs. learning the idea',
      body: 'A rigid rulebook ignores the nuances (high bias). A student who memorizes every typo in last year’s exam nails practice questions yet panics on a new test (high variance).',
      takeaway: 'Balance flexibility so your model handles brand-new examples cleanly.',
    },
    'attention-spotlight': {
      headline: 'Reading with a highlighter in a crowded library',
      body: 'Instead of remembering an entire book inside one tiny sticky note, every word holds a flashlight and shines it directly onto the exact earlier words it needs—no matter how many pages back they sit.',
      takeaway: 'Every word dynamically asks every other word: “Are you relevant to me right now?”',
    },
    'vector-dot-product': {
      headline: 'Two compass needles checking if they agree',
      body: 'If you and a friend walk in the same direction, you help each other (high positive dot product). Walk sideways to each other and you add zero help (0). Walk opposite ways and you cancel out (negative).',
      takeaway: 'Dot product is simply a fast “how aligned are these two arrows?” score.',
    },
    'matrix-transform': {
      headline: 'Stretching a rubber sheet with a grid drawn on it',
      body: 'Multiplying by a matrix does not just scramble numbers—it pulls, rotates, tilts, or squashes the entire space like printing a map on a stretchy rubber mat and dragging its corners.',
      takeaway: 'Matrices are geometric moves that keep straight grid lines straight.',
    },
    'softmax-explorer': {
      headline: 'Splitting 100 votes across favorite restaurants',
      body: 'Raw scores might be ugly like [2.4, 0.3, -1.0]. Softmax converts them into clean percentages that add up to 100%. Temperature is the “hype” dial: low temperature crowns one landslide winner; high temperature shares votes calmly.',
      takeaway: 'Softmax turns messy scores into a valid probability pie chart.',
    },
    'embeddings-tokenizer': {
      headline: 'LEGO bricks placed on a giant meaning map',
      body: 'First, sentences snap into reusable LEGO word-chunks (tokens). Then each chunk gets GPS coordinates on a map where “cat” and “dog” live on the same street, while “toaster” lives miles away.',
      takeaway: 'Similar meanings become nearby addresses in number space.',
    },
    'rnn-bottleneck': {
      headline: 'Playing Telephone down a long hallway',
      body: 'An RNN passes a single whispered summary note from word 1 to word 2 to word 20. By the end of the hall, the earliest clue gets blurry and cramped. Attention skips the hallway completely and lets everyone talk in parallel.',
      takeaway: 'Sequential chains forget distant words; parallel bridges reach everywhere in 1 hop.',
    },
    'scaled-attention': {
      headline: 'Turning down the microphone before it screeches',
      body: 'When scores add up across 512 dimensions, the numbers explode like stacking hundreds of speakers together. Dividing by √d_k turns the volume dial back to a comfortable level so Softmax keeps learning instead of freezing at 100% / 0%.',
      takeaway: 'Scaling keeps scores calm so gradients keep flowing smoothly.',
    },
    'multi-head-attention': {
      headline: 'Four specialists reading the same contract at once',
      body: 'One reader tracks who “it” refers to, another watches verbs and actions, a third checks sentence distance, and a fourth tracks tone. At the end, they compare notes into one rich summary.',
      takeaway: 'Multiple heads catch several kinds of relationships simultaneously.',
    },
    'positional-encoding': {
      headline: 'Musical timestamps stamped on every word',
      body: 'Because a Transformer reads every word at the exact same instant, “Dog bites man” and “Man bites dog” would look identical. Adding gentle wave patterns gives every seat number a unique ripple signature.',
      takeaway: 'Waves stamp word order onto parallel tokens without breaking spacing.',
    },
    'transformer-block': {
      headline: 'A multi-story assembly line with express elevators',
      body: 'Each Transformer layer lets words talk (Attention), think privately (Feed-Forward), take the express shortcut straight past (Residual Skip), and stay balanced (LayerNorm). Decoders add blindfolds so future words stay hidden.',
      takeaway: 'Attention + MLP + Skip Shortcuts + LayerNorm = scalable modern intelligence.',
    },
    'probability-bayes': {
      headline: 'Updating your hunch after a new clue arrives',
      body: 'Start with how common something usually is (prior), weigh how surprising the new clue would be (likelihood), and combine them instead of jumping straight to conclusions.',
      takeaway: 'Never ignore the base rate when interpreting a test or alert.',
    },
    'linear-geometry': {
      headline: 'Finding the flattest glass pane slicing through data points',
      body: 'Linear models tilt and slide a flat ruler or sheet so points fall as close to it—or as cleanly split by it—as possible.',
      takeaway: 'Weights steer the angle; the bias slides the sheet up or down.',
    },
    'data-scaling': {
      headline: 'Measuring apples and houses on the same ruler',
      body: 'If one column uses pennies and another uses miles, distance formulas ignore the miles completely. Scaling puts every feature on fair, comparable footing.',
      takeaway: 'Standardize scales before measuring distances or optimizing.',
    },
    'decision-boundary': {
      headline: 'Drawing the cleanest fence between two neighborhoods',
      body: 'A classifier draws a fence separating groups. Smooth fences generalize to new visitors; jittery fences chase every stray lawn ornament.',
      takeaway: 'Keep margins generous so new points land on the right side.',
    },
    'evaluation-roc': {
      headline: 'Tuning a smoke detector’s sensitivity dial',
      body: 'Too sensitive and burnt toast triggers the alarm constantly (false positives). Too strict and real smoke gets missed (low recall).',
      takeaway: 'Pick thresholds based on real-world cost, never raw accuracy alone.',
    },
    'clustering-centroids': {
      headline: 'Placing coffee shops right in the middle of customer clusters',
      body: 'Drop a few pins on a map, assign each person to the nearest pin, move each pin to the center of its fans, and repeat until nobody switches.',
      takeaway: 'Centroids naturally drift to the densest neighborhoods.',
    },
    'rl-policy': {
      headline: 'Teaching a puppy with treat trails across a maze',
      body: 'Immediate treats feel great, yet the biggest jackpot waits at the exit. Discount factor γ decides how far ahead the puppy plans.',
      takeaway: 'Trial, reward, and patience turn guesses into winning policies.',
    },
    'time-series': {
      headline: 'Forecasting tomorrow’s weather without peeking at next week',
      body: 'Trends, weekly ripples, and sudden surprises stack together over time. Always test your forecast strictly forward—never shuffle past and future.',
      takeaway: 'Respect the arrow of time when splitting and engineering features.',
    },
    'ml-systems': {
      headline: 'Running a restaurant kitchen, not just writing one recipe',
      body: 'Training a model is like inventing a great dish once. Shipping an ML system means sourcing clean ingredients, checking freshness, packaging transforms together, and watching for drifting tastes.',
      takeaway: 'Bundle preprocessing, monitoring, and model weights as one living system.',
    },
  };

  return (
    byKind[lesson.sandboxKind] ?? {
      headline: lesson.analogyTitle,
      body: lesson.analogySummary,
      takeaway: lesson.sandbox.keyInsight,
    }
  );
}

/* ------------------------------------------------------------------
 * Variable Glossary for Aria's "Show the Math" KaTeX Overlay
 * ------------------------------------------------------------------ */
const FORMULA_BREAKDOWNS: Partial<Record<SandboxKind, { symbol: string; meaning: string }[]>> = {
  'gradient-descent': [
    { symbol: '\\theta', meaning: 'Current model parameter position on the hill' },
    { symbol: '\\eta', meaning: 'Learning rate — step size multiplier per update' },
    { symbol: '\\nabla L(\\theta)', meaning: 'Slope pointing steeply uphill (we subtract it)' },
  ],
  'bias-variance': [
    { symbol: '\\text{Bias}^2', meaning: 'Error from overly rigid simplifying assumptions' },
    { symbol: '\\text{Var}', meaning: 'Sensitivity to random noise in the training sample' },
    { symbol: '\\sigma^2', meaning: 'Irreducible background measurement noise floor' },
  ],
  'attention-spotlight': [
    { symbol: 'Q, K, V', meaning: 'Query (asks), Key (advertises), Value (payload)' },
    { symbol: 'QK^\\top', meaning: 'All pairwise dot-product alignment scores at once' },
    { symbol: '\\sqrt{d_k}', meaning: 'Variance stabilizer preventing Softmax saturation' },
  ],
  'vector-dot-product': [
    { symbol: '\\mathbf{a} \\cdot \\mathbf{b}', meaning: 'Signed overlap measuring directional similarity' },
    { symbol: '\\|\\mathbf{a}\\|,\\|\\mathbf{b}\\|', meaning: 'Arrow lengths (magnitudes)' },
    { symbol: '\\cos\\theta', meaning: 'Pure alignment angle between -1 and +1' },
  ],
  'matrix-transform': [
    { symbol: 'A', meaning: 'Linear map storing where basis vectors land' },
    { symbol: '\\det(A)', meaning: 'Area scaling factor (0 means space collapses flat)' },
    { symbol: 'A\\mathbf{x}', meaning: 'Transformed coordinates in the warped grid' },
  ],
  'softmax-explorer': [
    { symbol: 'z_i', meaning: 'Raw unnormalized logit score for option i' },
    { symbol: '\\tau', meaning: 'Temperature dial (low = sharp, high = uniform)' },
    { symbol: '\\sum e^{z_j/\\tau}', meaning: 'Normalizer guaranteeing probabilities sum to 1' },
  ],
  'embeddings-tokenizer': [
    { symbol: 'E', meaning: 'Lookup table mapping token IDs to dense vectors' },
    { symbol: 'd_{\\text{model}}', meaning: 'Number of semantic coordinates per token' },
    { symbol: '\\cos(u,v)', meaning: 'Meaning similarity between two token embeddings' },
  ],
  'rnn-bottleneck': [
    { symbol: 'h_t', meaning: 'Compressed hidden state carrying all history so far' },
    { symbol: '\\prod W_h', meaning: 'Repeated matrix products shrinking gradients to zero' },
    { symbol: 'O(1)', meaning: 'Direct path length between any two words in Attention' },
  ],
  'scaled-attention': [
    { symbol: '\\mathrm{Var}(\\mathbf{q}\\cdot\\mathbf{k})', meaning: 'Grows linearly as d_k when unscaled' },
    { symbol: '1/\\sqrt{d_k}', meaning: 'Rescales score variance safely back to ≈ 1' },
    { symbol: '\\text{softmax}', meaning: 'Smoothly distributes focus without killing gradients' },
  ],
  'multi-head-attention': [
    { symbol: 'h', meaning: 'Number of parallel attention perspectives (heads)' },
    { symbol: 'W_i^Q, W_i^K, W_i^V', meaning: 'Learned lens matrices for head i' },
    { symbol: 'W^O', meaning: 'Projection combining every head’s discoveries' },
  ],
  'positional-encoding': [
    { symbol: 'pos', meaning: 'Token index in the sequence (0, 1, 2, ...)' },
    { symbol: '2i, 2i+1', meaning: 'Even dims use sine; odd dims use cosine' },
    { symbol: '10000^{2i/d}', meaning: 'Geometric wavelengths from rapid to slow ripples' },
  ],
  'transformer-block': [
    { symbol: 'x + \\text{SubLayer}(x)', meaning: 'Residual skip highway preserving clean gradients' },
    { symbol: '\\text{LayerNorm}', meaning: 'Re-centers & scales each token vector to steady variance' },
    { symbol: 'M_{ij}=-\\infty', meaning: 'Causal mask blocking Decoder tokens from peeking ahead' },
  ],
};

export function AriaMathOverlay({
  open,
  lesson,
  onClose,
}: {
  open: boolean;
  lesson: Lesson;
  onClose: () => void;
}) {
  const breakdown = FORMULA_BREAKDOWNS[lesson.sandboxKind] ?? [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="studio-card w-full max-w-xl rounded-2xl p-6 shadow-2xl"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <CompanionFigure companion="aria" displayMode="badge" mood="exploring" size="sm" />
                <div>
                  <div
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--accent-blue)' }}
                  >
                    <Sigma className="h-3 w-3" />
                    Aria&apos;s Power · Show the Math
                  </div>
                  <h3 className="text-lg font-semibold">{lesson.coreEquation.label}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close math overlay"
                className="studio-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              className="mt-4 overflow-x-auto rounded-xl border px-5 py-5 text-center"
              style={{ borderColor: 'var(--accent-blue)', backgroundColor: 'var(--canvas-bg)' }}
            >
              <MathFormula latex={lesson.coreEquation.latex} display className="text-base sm:text-lg" />
            </div>

            <p className="mt-3 text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--fg-muted)' }}>
              {lesson.coreEquation.caption}
            </p>

            {breakdown.length > 0 && (
              <div className="mt-4 space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                <div className="text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
                  Symbol Breakdown
                </div>
                <div className="grid gap-2">
                  {breakdown.map((row) => (
                    <div
                      key={row.symbol}
                      className="flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                    >
                      <span
                        className="min-w-[88px] shrink-0 rounded-md px-2 py-1 text-center font-mono"
                        style={{ backgroundColor: 'var(--surface-subtle)' }}
                      >
                        <MathFormula latex={row.symbol} />
                      </span>
                      <span style={{ color: 'var(--fg-muted)' }}>{row.meaning}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="studio-btn-primary min-h-[42px] rounded-xl px-5 py-2 text-xs font-semibold"
              >
                Got the math
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------
 * Entropy's "60-Sec Rescue" — Quick 3-Card Lightning Review Modal
 * ------------------------------------------------------------------ */
interface RescueCard {
  id: string;
  title: string;
  question: string;
  answer: string;
  hint: string;
  sourceLabel: string;
  lessonId: string;
  flashcard?: VisualFlashcard;
}

export function EntropyRescueModal({
  open,
  lesson,
  lessonMap,
  adaptiveStore,
  onRateFlashcard,
  onClose,
}: {
  open: boolean;
  lesson: Lesson;
  lessonMap: Map<string, LessonSummary>;
  adaptiveStore: AdaptiveStore;
  onRateFlashcard: (card: VisualFlashcard, quality: ReviewQuality) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [doneCount, setDoneCount] = useState(0);

  const rescueCards = useMemo<RescueCard[]>(() => {
    const now = new Date();
    const list: RescueCard[] = [];

    // 1. Overdue flashcards/questions across the curriculum first
    for (const [cardId, state] of Object.entries(adaptiveStore.cards)) {
      if (list.length >= 3) break;
      if (!isCardDue(state, now)) continue;
      const summary = lessonMap.get(state.lessonId);
      if (!summary) continue;
      const matchFc = summary.flashcards.find((f) => f.id === cardId);
      const matchQz = summary.quizzes.find((q) => q.id === cardId);
      if (matchFc) {
        list.push({
          id: cardId,
          title: summary.title,
          question: matchFc.question,
          answer: `Core intuition from #${summary.orderIndex} ${summary.title} (${summary.analogyTitle}).`,
          hint: 'Overdue SM-2 card rescued before memory fades.',
          sourceLabel: 'Overdue Review',
          lessonId: summary.id,
        });
      } else if (matchQz) {
        list.push({
          id: cardId,
          title: summary.title,
          question: matchQz.question,
          answer: `Revisit #${summary.orderIndex} ${summary.title} to reinforce this scenario.`,
          hint: matchQz.errorTag ? `Focus tag: ${matchQz.errorTag}` : 'Overdue scenario check.',
          sourceLabel: 'Overdue Scenario',
          lessonId: summary.id,
        });
      }
    }

    // 2. Fill remaining slots up to 3 with current lesson's flashcards
    for (const fc of lesson.flashcards) {
      if (list.length >= 3) break;
      if (list.some((item) => item.id === fc.id)) continue;
      list.push({
        id: fc.id,
        title: lesson.title,
        question: fc.frontQuestion,
        answer: fc.backTakeaway,
        hint: fc.promptHint,
        sourceLabel: 'Lightning Recall',
        lessonId: lesson.id,
        flashcard: fc,
      });
    }

    // 3. Fallback with prerequisite headline if lesson has <3 flashcards
    for (const pid of lesson.prerequisites) {
      if (list.length >= 3) break;
      const p = lessonMap.get(pid);
      if (!p) continue;
      list.push({
        id: `prereq-rescue-${pid}`,
        title: p.title,
        question: p.flashcards[0]?.question ?? `What is the main intuition behind ${p.title}?`,
        answer: p.subtitle,
        hint: `Prerequisite link · ${p.analogyTitle}`,
        sourceLabel: 'Prerequisite Check',
        lessonId: p.id,
      });
    }

    return list.slice(0, 3);
  }, [adaptiveStore.cards, lesson, lessonMap, open]);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setRevealed(false);
    setSecondsLeft(60);
    setDoneCount(0);
  }, [open, lesson.id]);

  useEffect(() => {
    if (!open || step >= rescueCards.length) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [open, step, rescueCards.length]);

  const current = rescueCards[step];
  const finished = !current || step >= rescueCards.length;

  const advance = (quality: ReviewQuality) => {
    if (current?.flashcard) {
      onRateFlashcard(current.flashcard, quality);
    }
    setDoneCount((d) => d + 1);
    setRevealed(false);
    setStep((s) => s + 1);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="studio-card w-full max-w-lg rounded-2xl p-6 shadow-2xl"
            style={{ borderColor: 'var(--warn)', backgroundColor: 'var(--surface)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <CompanionFigure companion="entropy" displayMode="badge" mood={secondsLeft < 15 ? 'warning' : 'exploring'} size="sm" />
                <div>
                  <div
                    className="inline-flex items-center gap-1 text-[10.5px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--warn)' }}
                  >
                    <Zap className="h-3 w-3" />
                    Entropy&apos;s Power · 60-Sec Rescue
                  </div>
                  <h3 className="text-lg font-semibold">3-Card Lightning Review</h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!finished && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold"
                    style={{
                      borderColor: secondsLeft < 15 ? 'var(--danger)' : 'var(--warn)',
                      color: secondsLeft < 15 ? 'var(--danger)' : 'var(--warn)',
                    }}
                  >
                    <Timer className="h-3 w-3" />
                    {secondsLeft}s
                  </span>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close rescue review"
                  className="studio-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-xl"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {finished ? (
              <div className="mt-6 flex flex-col items-center py-4 text-center">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full border"
                  style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                >
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h4 className="mt-3 text-xl font-semibold">Memory Rescued!</h4>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  You cleared {doneCount} rapid card{doneCount === 1 ? '' : 's'} with {secondsLeft}s left on the clock.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="studio-btn-primary mt-5 min-h-[44px] rounded-xl px-6 py-2 text-xs font-semibold"
                >
                  Back to Lesson
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  <span
                    className="rounded-full border px-2 py-0.5 font-semibold"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--fg)' }}
                  >
                    Card {step + 1} of {rescueCards.length} · {current.sourceLabel}
                  </span>
                  <span className="truncate font-medium">{current.title}</span>
                </div>

                <div
                  className="min-h-[168px] rounded-xl border p-5"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                >
                  <p className="text-base leading-snug font-semibold">{current.question}</p>
                  {!revealed ? (
                    <p className="mt-3 inline-flex items-start gap-1.5 text-xs" style={{ color: 'var(--fg-muted)' }}>
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{current.hint}</span>
                    </p>
                  ) : (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-4 border-t pt-3 text-sm leading-relaxed"
                      style={{ borderColor: 'var(--border)', color: 'var(--fg)' }}
                    >
                      {current.answer}
                    </motion.div>
                  )}
                </div>

                {!revealed ? (
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="studio-btn-primary inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold"
                  >
                    <Eye className="h-4 w-4" />
                    Reveal Answer
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => advance(1)}
                      className="min-h-[48px] rounded-xl border-2 px-4 py-2 text-xs font-bold transition active:scale-[0.97]"
                      style={{ borderColor: 'var(--warn)', backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
                    >
                      Still Fuzzy
                    </button>
                    <button
                      type="button"
                      onClick={() => advance(4)}
                      className="min-h-[48px] rounded-xl border-2 px-4 py-2 text-xs font-bold transition active:scale-[0.97]"
                      style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                    >
                      Got It Fast!
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
