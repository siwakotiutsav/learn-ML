import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertOctagon,
  CheckCircle2,
  RotateCcw,
  SkipForward,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { SandboxKind } from '../../types/lesson';

export interface MisconceptionTrap {
  id: string;
  title: string;
  context: string;
  steps: string[];
  bugStepIndex: number;
  whyWrong: string;
  howToFix: string;
  spokenFeedback: string;
}

const TRAPS_BY_DOMAIN: Record<SandboxKind, MisconceptionTrap> = {
  'data-scaling': {
    id: 'trap-scaling-leak',
    title: 'Data Leakage Before Splitting',
    context: 'An engineer builds a customer churn pipeline and gets 98% validation accuracy—yet production collapses.',
    steps: [
      '1. Load 10,000 customer records with age, tenure, and balance.',
      '2. Fit StandardScaler across the entire 10,000-row feature matrix.',
      '3. Split the scaled matrix 80/20 into train and validation sets.',
      '4. Train LogisticRegression on X_train and evaluate on X_val.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Step 2 computed mean and standard deviation using validation rows before splitting, leaking unseen distribution statistics into training.',
    howToFix: 'Split first (Step 3 before Step 2) or wrap StandardScaler inside a scikit-learn Pipeline.',
    spokenFeedback: 'Watch out for step two! Fitting your scaler on the full dataset leaks test statistics into training. Always split first or use a pipeline.',
  },
  'evaluation-roc': {
    id: 'trap-accuracy-imbalance',
    title: 'The 99% Accuracy Illusion',
    context: 'A medical team screens for a rare 0.8% condition and celebrates a model scoring 99.2% validation accuracy.',
    steps: [
      '1. Collect 10,000 patient scans (80 positive, 9,920 negative).',
      '2. Perform a stratified 80/20 train-test split.',
      '3. Train a baseline classifier with default cross-entropy loss.',
      '4. Select the model solely because test accuracy reached 99.2%.',
    ],
    bugStepIndex: 3,
    whyWrong: 'Predicting "healthy" for every single patient yields 99.2% accuracy while missing 100% of actual sick cases (0% recall).',
    howToFix: 'Evaluate imbalanced tasks with Precision-Recall AUC, Recall at fixed precision, and F1-score instead of raw accuracy.',
    spokenFeedback: 'Step four is the classic imbalance trap. When positives are under one percent, predicting zero every time hits ninety-nine percent accuracy while catching nobody.',
  },
  'gradient-descent': {
    id: 'trap-gradient-sign',
    title: 'Walking Uphill on the Loss Bowl',
    context: 'A custom optimizer computes analytic derivatives cleanly, yet training loss climbs higher every single step.',
    steps: [
      '1. Initialize model weights near zero with small random noise.',
      '2. Compute forward predictions and mean squared error loss.',
      '3. Evaluate the gradient dL/dw pointing in the direction of steepest increase.',
      '4. Update weights using w = w + lr * grad to minimize loss.',
    ],
    bugStepIndex: 3,
    whyWrong: 'The gradient always points uphill (steepest ascent). Adding `+ lr * grad` walks up the loss mountain instead of descending.',
    howToFix: 'Subtract the gradient: `w = w - lr * grad` to move downhill.',
    spokenFeedback: 'Step four flips the sign. Because the gradient points steeply uphill, you must subtract it to descend into the loss valley.',
  },
  'bias-variance': {
    id: 'trap-train-selection',
    title: 'Choosing Model Complexity on Training Loss',
    context: 'A student compares polynomial degrees 1 through 15 and deploys degree 15 because its error is near zero.',
    steps: [
      '1. Gather 40 noisy sensor readings along a smooth curve.',
      '2. Fit candidate polynomials of degree 1, 3, 7, and 15.',
      '3. Pick degree 15 because it achieves the lowest MSE on the training set.',
      '4. Deploy degree 15 to forecast unseen future readings.',
    ],
    bugStepIndex: 2,
    whyWrong: 'Training error drops monotonically as complexity rises—degree 15 simply memorized random sensor noise (extreme variance).',
    howToFix: 'Always select complexity using held-out validation or k-fold cross-validation error to find the U-curve sweet spot.',
    spokenFeedback: 'Step three falls into the overfitting trap. Training error always favors memorization; pick complexity using held-out validation error instead.',
  },
  'attention-spotlight': {
    id: 'trap-unscaled-attention',
    title: 'Saturating Softmax in High-Dimensional Attention',
    context: 'Scaling a Transformer from d_k=16 to d_k=512 causes attention gradients to vanish almost immediately.',
    steps: [
      '1. Project each token embedding into Query, Key, and Value vectors of size 512.',
      '2. Compute raw alignment scores S = Q @ K.T directly into Softmax without dividing by sqrt(d_k).',
      '3. Multiply Softmax weights by Value vectors V.',
      '4. Backpropagate cross-entropy loss through all layers.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Dot products in 512 dimensions grow in variance by 512x, pushing Softmax into extreme 0/1 saturation where gradients vanish.',
    howToFix: 'Divide `Q @ K.T` by `sqrt(d_k)` before Softmax so score variance stays near 1.',
    spokenFeedback: 'Step two skips scaling by the square root of d k. In high dimensions, raw dot products blow up and saturate Softmax so gradients vanish.',
  },
  'time-series': {
    id: 'trap-time-shuffle',
    title: 'Randomly Shuffling Time-Series Splits',
    context: 'A stock demand forecaster looks astonishing in 5-fold cross-validation but fails live next week.',
    steps: [
      '1. Collect 3 years of daily electricity demand with weekend seasonality.',
      '2. Engineer rolling 7-day lag features for each day.',
      '3. Run random 5-fold cross-validation with shuffle=True.',
      '4. Report low RMSE and ship the forecaster to operations.',
    ],
    bugStepIndex: 2,
    whyWrong: 'Shuffling lets the model train on Thursday and Saturday to interpolate Friday—peeking directly into the future.',
    howToFix: 'Use expanding-window chronological validation (`TimeSeriesSplit`) so training strictly precedes test timestamps.',
    spokenFeedback: 'Step three leaks the future into the past. Never shuffle time series—always validate strictly forward in chronological order.',
  },
  'clustering-centroids': {
    id: 'trap-unscaled-pca',
    title: 'Unit Dominance in PCA & K-Means',
    context: 'Customer segmentation puts 99% weight on annual income and completely ignores purchase frequency.',
    steps: [
      '1. Assemble matrix with column A = visits/month (1..12) and column B = income ($20,000..$180,000).',
      '2. Pass the raw unscaled matrix directly into K-Means and PCA.',
      '3. Inspect PC1 and find it explains 99.9% of total variance.',
      '4. Conclude that purchase frequency carries no information.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Euclidean distance and variance are dominated by raw numerical scale—dollars have billions of times larger squared spread than monthly visits.',
    howToFix: 'Standardize features (`StandardScaler`) before running K-Means, DBSCAN, or PCA.',
    spokenFeedback: 'Step two lets dollar units hijack every distance and variance calculation. Always standardize feature scales before clustering or PCA.',
  },
  'decision-boundary': {
    id: 'trap-wrong-c',
    title: 'Inverted Regularization Parameter C',
    context: 'An SVM is severely overfitting noisy points, so the developer increases C from 1.0 to 1000.0 to regularize harder.',
    steps: [
      '1. Standardize input features strictly inside a Pipeline.',
      '2. Observe 99% train accuracy vs 68% validation accuracy (overfitting).',
      '3. Increase SVC(C=1000.0) expecting stronger regularization.',
      '4. Notice validation accuracy drops even lower.',
    ],
    bugStepIndex: 2,
    whyWrong: 'In scikit-learn, `C = 1 / lambda` is inverse regularization strength. Raising `C` to 1000 relaxes the penalty and forces an even tighter, wigglier fit.',
    howToFix: 'Decrease `C` (e.g. `0.1` or `0.05`) to widen the margin and smooth the boundary.',
    spokenFeedback: 'Step three reverses the knob. In scikit-learn, C is inverse regularization—making C smaller smooths the boundary and reduces overfitting.',
  },
  'probability-bayes': {
    id: 'trap-base-rate',
    title: 'Ignoring the Base Rate (Prior)',
    context: 'A fraud alert system has 95% sensitivity and 5% false alarms on 0.1% fraud rate, and analysts assume 95% of alerts are real fraud.',
    steps: [
      '1. Measure detector sensitivity P(Alert | Fraud) = 95%.',
      '2. Measure false positive rate P(Alert | Legit) = 5%.',
      '3. Observe an alert fire on a transaction.',
      '4. Conclude P(Fraud | Alert) = 95% without factoring in the 0.1% base rate.',
    ],
    bugStepIndex: 3,
    whyWrong: 'Confusing `P(Alert | Fraud)` with `P(Fraud | Alert)` ignores that 5% of 99.9% legitimate traffic creates ~50x more false alerts than true fraud.',
    howToFix: 'Apply Bayes theorem with the prior (`0.001`): posterior probability is only ~1.9%.',
    spokenFeedback: 'Step four falls for the base-rate fallacy. Sensitivity is not the same as posterior probability when the true event is very rare.',
  },
  'linear-geometry': {
    id: 'trap-collinear-weights',
    title: 'Trusting Raw Coefficients Under Multicollinearity',
    context: 'A house model includes both square-feet and square-meters, and its linear weights flip to huge opposite signs.',
    steps: [
      '1. Include both `area_sqft` and `area_sqm` as input features.',
      '2. Fit unregularized ordinary least squares linear regression.',
      '3. Interpret the negative weight on `area_sqm` to mean bigger homes cost less.',
      '4. Present the coefficient plot to stakeholders.',
    ],
    bugStepIndex: 2,
    whyWrong: 'Perfectly collinear features make `X.T @ X` nearly singular, causing opposite-sign weights to cancel each other wildly without reflecting causal meaning.',
    howToFix: 'Drop redundant collinear columns (check VIF) or add L2 Ridge regularization.',
    spokenFeedback: 'Step three misinterprets collinear weights. Redundant features split and cancel each other with wild opposite signs unless pruned or regularized.',
  },
  'rl-policy': {
    id: 'trap-zero-gamma',
    title: 'Myopic Discount Factor (γ = 0)',
    context: 'A maze agent grabs a tiny +1 reward in a dead end and never reaches the +100 goal two steps away.',
    steps: [
      '1. Define rewards: +1 at a dead-end coin, +100 at the maze exit.',
      '2. Set discount factor gamma = 0.0 during Q-learning updates.',
      '3. Run 5,000 training episodes with epsilon-greedy exploration.',
      '4. Watch the policy always turn into the dead end.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Setting `gamma = 0.0` zeroes out `gamma * max Q(s\', a\')`, blinding the agent to all future rewards beyond the immediate next step.',
    howToFix: 'Set `gamma` close to `0.9–0.99` so future exit rewards propagate backward along the path.',
    spokenFeedback: 'Step two sets gamma to zero, making the agent completely shortsighted so it ignores the distant exit reward.',
  },
  'ml-systems': {
    id: 'trap-serving-skew',
    title: 'Training-Serving Preprocessing Skew',
    context: 'An offline model scores great in notebooks, yet live API predictions are wildly off.',
    steps: [
      '1. Clean missing values and apply log1p + StandardScaler in a Jupyter notebook.',
      '2. Export only `model.pkl` (the bare estimator weights) without the preprocessing pipeline.',
      '3. Build a FastAPI endpoint that feeds raw JSON numbers directly into `model.predict()`.',
      '4. Wonder why production predictions drift far outside valid ranges.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Exporting bare model weights leaves behind the training scaler and feature transforms, creating immediate training-serving skew.',
    howToFix: 'Serialize the entire fitted `Pipeline` (preprocessing + estimator) as a single versioned artifact.',
    spokenFeedback: 'Step two drops the preprocessing transforms before deployment. Always bundle preprocessing and model weights together in one artifact.',
  },
  'vector-dot-product': {
    id: 'trap-dot-magnitude',
    title: 'Ignoring Vector Length in Similarity',
    context: 'A search engine ranks one repeated filler word higher than an exact concise match.',
    steps: [
      '1. Represent every document as an unnormalized word-count vector.',
      '2. Compute raw dot product `query · doc` instead of cosine similarity.',
      '3. Pick the top scoring document for a 2-word user query.',
      '4. Notice a rambling 5,000-word article beats a sharp 40-word answer.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Raw dot products reward huge vector length, so long noisy documents overpower smaller perfectly aligned ones.',
    howToFix: 'Divide by vector norms (`cos θ = (a·b)/(‖a‖‖b‖)`) when pure directional similarity matters.',
    spokenFeedback: 'Step two lets vector length hijack similarity scores. Normalize by vector norms to measure pure angle.',
  },
  'matrix-transform': {
    id: 'trap-matrix-order',
    title: 'Swapping Matrix Multiplication Order',
    context: 'A neural projection pipeline crashes or mixes token dimensions into batch dimensions silently.',
    steps: [
      '1. Token matrix `X` has shape `(seq_len, d_model)` = `(12, 64)`.',
      '2. Weight matrix `W_Q` has shape `(64, 64)` transforming feature space.',
      '3. Compute `W_Q @ X` intending to transform each token embedding.',
      '4. Observe shape mismatch or inverted meaning axes.',
    ],
    bugStepIndex: 2,
    whyWrong: 'Matrix multiplication is NOT commutative (`A @ B ≠ B @ A`). You must multiply `X @ W_Q` so the inner dimension `d_model = 64` contracts cleanly.',
    howToFix: 'Apply row-major linear transforms as `X @ W_Q` to preserve `(seq_len, d_k)`.',
    spokenFeedback: 'Step three flips multiplication order. Matrix products are not commutative—match inner feature dimensions carefully.',
  },
  'softmax-explorer': {
    id: 'trap-softmax-overflow',
    title: 'Exponentiating Unshifted Logits',
    context: 'Training suddenly outputs `NaN` loss the moment one logit reaches 100.',
    steps: [
      '1. Gather raw model logits `z = [12.0, 95.0, 102.0]`.',
      '2. Run `np.exp(z) / np.sum(np.exp(z))` directly in float32.',
      '3. `exp(102)` overflows to `inf`, producing `inf / inf = NaN`.',
      '4. Gradients wipe out every weight in the network.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Floating-point `exp(x)` overflows rapidly past ~88 in float32, turning Softmax outputs into `NaN`.',
    howToFix: 'Always subtract `np.max(z)` first (`np.exp(z - max(z))`)—it gives identical probabilities with zero overflow.',
    spokenFeedback: 'Step two overflows floating point exponentials. Always subtract the row maximum before exponentiating.',
  },
  'embeddings-tokenizer': {
    id: 'trap-word-oov',
    title: 'Forgetting Subword Tokenization',
    context: 'A chatbot turns every typo or new technical term into `<UNK>`, losing all meaning.',
    steps: [
      '1. Build a rigid dictionary containing only whole English words seen in training.',
      '2. Drop unseen words like `"transformers-v4"` or `"unbelievable"` to token ID 0 (`<UNK>`).',
      '3. Look up embeddings for each token ID.',
      '4. Watch accuracy collapse on domain jargon and new names.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Whole-word vocabularies cannot represent new compound words, typos, or code identifiers without exploding in size.',
    howToFix: 'Use subword tokenization (BPE / WordPiece) so unfamiliar words decompose gracefully into known chunks.',
    spokenFeedback: 'Step two discards unknown words as blind placeholders. Subword tokenization breaks rare words into meaningful known pieces.',
  },
  'rnn-bottleneck': {
    id: 'trap-rnn-parallel',
    title: 'Expecting Sequential RNNs to Parallelize Across Time',
    context: 'Buying 8× larger GPUs fails to speed up training on a 2,000-token RNN.',
    steps: [
      '1. Feed a 2,000-token sequence into a standard vanilla RNN layer.',
      '2. Attempt to compute hidden states `h_1 ... h_2000` simultaneously across GPU cores.',
      '3. Discover `h_t` mathematically waits for `h_{t-1}` to finish first.',
      '4. Watch GPU utilization stall on long documents.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Because every hidden state depends strictly on the previous step, RNNs cannot process sequence positions in parallel.',
    howToFix: 'Replace recurrence with parallel self-attention so every token attends across the full sequence in one matrix multiply.',
    spokenFeedback: 'Step two hits the sequential dependency wall. Each RNN state waits for the step before it—Transformers break that lock.',
  },
  'scaled-attention': {
    id: 'trap-missing-sqrt-dk',
    title: 'Skipping the 1/√d_k Scaling Factor',
    context: 'Widening attention heads from 16 to 512 stalls training loss completely flat.',
    steps: [
      '1. Project tokens into Queries and Keys of dimension `d_k = 512`.',
      '2. Feed raw `Q @ K.T` straight into Softmax without dividing by `sqrt(512)`.',
      '3. Multiply attention weights by Value vectors `V`.',
      '4. Backpropagate loss and wonder why gradients sit near zero.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Variance of dot products scales proportionally to `d_k`, driving Softmax to extreme 0/1 saturation where gradients vanish.',
    howToFix: 'Scale logits by `1 / sqrt(d_k)` before Softmax so variance stays close to 1.',
    spokenFeedback: 'Step two omits square root scaling, saturating Softmax and suffocating gradients in high dimensions.',
  },
  'multi-head-attention': {
    id: 'trap-mha-same-init',
    title: 'Zero/Identical Initialization Across Heads',
    context: 'An 8-head Transformer performs no better than a single-head model despite 8× compute.',
    steps: [
      '1. Initialize all 8 heads with the exact same `W_Q`, `W_K`, `W_V` weights.',
      '2. Run parallel attention across all 8 heads on every training batch.',
      '3. Receive identical gradients for every single head.',
      '4. Notice all 8 heads track the exact same word forever.',
    ],
    bugStepIndex: 0,
    whyWrong: 'Symmetry prevents identically initialized heads from specializing in different relationships (pronouns, verbs, syntax).',
    howToFix: 'Initialize every head independently with random orthogonal/Xavier projections so each learns a distinct lens.',
    spokenFeedback: 'Step one traps every head in symmetry. Distinct random initializations let heads specialize in parallel.',
  },
  'positional-encoding': {
    id: 'trap-no-positional',
    title: 'Deleting Positional Encodings',
    context: 'A Transformer translates "The cat chased the dog" identically to "The dog chased the cat".',
    steps: [
      '1. Convert words into embeddings `[e_1, e_2, ..., e_n]`.',
      '2. Skip adding positional encodings to test if attention infers order on its own.',
      '3. Pass embeddings straight into multi-head self-attention.',
      '4. Discover swapping word positions leaves outputs unchanged.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Pure self-attention is permutation-equivariant: without positional signals, it behaves like an order-blind bag of words.',
    howToFix: 'Add sinusoidal positional encodings (or RoPE) before the first attention layer so token positions carry unique geometry.',
    spokenFeedback: 'Step two makes the Transformer completely order-blind. Attention treats sentences like shuffled bags unless you stamp positions.',
  },
  'transformer-block': {
    id: 'trap-decoder-leak',
    title: 'Forgetting the Causal Mask in Decoder Self-Attention',
    context: 'An autoregressive language model hits 99.9% training accuracy yet generates gibberish at inference.',
    steps: [
      '1. Shift target tokens by one position for next-token prediction.',
      '2. Run bidirectional self-attention across the entire target sequence during training.',
      '3. Measure near-zero cross-entropy loss on validation targets.',
      '4. Generate text token-by-token live and watch quality collapse.',
    ],
    bugStepIndex: 1,
    whyWrong: 'Without an upper-triangular causal mask (`-∞` on future columns), token `t` reads token `t+1` directly from the input!',
    howToFix: 'Apply a causal mask inside Decoder self-attention so every token only attends to itself and past positions.',
    spokenFeedback: 'Step two lets the Decoder peek at future answers during training. Add a causal mask to keep prediction honest.',
  },
};

interface MisconceptionTrapCardProps {
  sandboxKind: SandboxKind;
  onResult?: (caught: boolean) => void;
  onSkip?: () => void;
}

export function MisconceptionTrapCard({
  sandboxKind,
  onResult,
  onSkip,
}: MisconceptionTrapCardProps) {
  const trap = TRAPS_BY_DOMAIN[sandboxKind] ?? TRAPS_BY_DOMAIN['data-scaling'];
  const [picked, setPicked] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);

  if (hidden) return null;

  const answered = picked !== null;
  const caught = answered && picked === trap.bugStepIndex;

  const speakFeedback = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(trap.spokenFeedback);
    utt.rate = 1.04;
    window.speechSynthesis.speak(utt);
  };

  const handlePick = (idx: number) => {
    if (answered) return;
    setPicked(idx);
    onResult?.(idx === trap.bugStepIndex);
  };

  return (
    <div className="studio-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase"
            style={{ borderColor: 'var(--warn)', backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
          >
            <AlertOctagon className="h-3 w-3" />
            Misconception Trap · Tap the Flawed Step
          </span>
          <h3 className="mt-2 text-lg font-semibold">{trap.title}</h3>
          <p className="mt-1 text-xs leading-relaxed sm:text-sm" style={{ color: 'var(--fg-muted)' }}>
            {trap.context}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setHidden(true);
            onSkip?.();
          }}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
          style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
        >
          Skip trap
          <SkipForward className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-4 space-y-2">
        {trap.steps.map((line, idx) => {
          const isBug = idx === trap.bugStepIndex;
          const isPicked = picked === idx;
          let borderColor = 'var(--border)';
          let bg = 'var(--canvas-bg)';

          if (answered) {
            if (isBug) {
              borderColor = 'var(--ok)';
              bg = 'var(--ok-soft)';
            } else if (isPicked) {
              borderColor = 'var(--danger)';
              bg = 'var(--danger-soft)';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={answered}
              onClick={() => handlePick(idx)}
              className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left font-mono text-xs leading-relaxed transition hover:border-[var(--border-strong)] active:scale-[0.99]"
              style={{ borderColor, backgroundColor: bg, color: 'var(--fg)' }}
            >
              <span>{line}</span>
              {answered && isBug && (
                <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase" style={{ backgroundColor: 'var(--ok)', color: '#fff' }}>
                  Bug here
                </span>
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {answered && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-xl border p-4"
            style={{
              borderColor: caught ? 'var(--ok)' : 'var(--warn)',
              backgroundColor: caught ? 'var(--ok-soft)' : 'var(--warn-soft)',
            }}
          >
            <div className="flex items-start gap-2.5">
              {caught ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--ok)' }} />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--warn)' }} />
              )}
              <div className="flex-1 space-y-1.5 text-xs leading-relaxed sm:text-sm">
                <p className="font-semibold">
                  {caught ? 'Sharp eye — you caught the hidden ML bug!' : `The flaw sits in Step ${trap.bugStepIndex + 1}.`}
                </p>
                <p style={{ color: 'var(--fg-muted)' }}>{trap.whyWrong}</p>
                <p>
                  <strong>Fix:</strong> {trap.howToFix}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={speakFeedback}
                className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Hear explanation
              </button>
              {!caught && (
                <button
                  type="button"
                  onClick={() => setPicked(null)}
                  className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Try again
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
