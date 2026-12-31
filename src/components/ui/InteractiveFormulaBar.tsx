import { useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import type { SandboxKind } from '../../types/lesson';

interface FormulaPreset {
  label: string;
  before: string;
  symbol: string;
  after: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  unit?: string;
  describe: (v: number) => string;
  plotPoints: (v: number) => { x: number; y: number }[];
  xLabel: string;
  yLabel: string;
}

function getFormulaPreset(kind: SandboxKind): FormulaPreset {
  switch (kind) {
    case 'gradient-descent':
      return {
        label: 'Interactive Step-Size Rule',
        before: 'θ_next = θ − ',
        symbol: 'η',
        after: ' · ∇L(θ)',
        min: 0.05,
        max: 1.15,
        step: 0.05,
        initial: 0.25,
        describe: (v) =>
          v < 0.15
            ? 'Tiny learning rate: stable but sluggish crawl.'
            : v > 0.95
              ? 'Too large! Steps overshoot the opposite canyon wall.'
              : 'Balanced stride: converges smoothly into the valley.',
        plotPoints: (lr) => {
          const pts: { x: number; y: number }[] = [];
          let w = 1.0;
          for (let i = 0; i <= 10; i++) {
            const loss = Math.min(2.2, w * w);
            pts.push({ x: i / 10, y: loss / 2.2 });
            w = w - lr * (2 * w);
          }
          return pts;
        },
        xLabel: 'Iteration step',
        yLabel: 'Loss L(θ)',
      };
    case 'bias-variance':
      return {
        label: 'Interactive Complexity Regularizer',
        before: 'J(w) = MSE(w) + ',
        symbol: 'λ',
        after: ' · ‖w‖²',
        min: 0,
        max: 2.0,
        step: 0.1,
        initial: 0.5,
        describe: (v) =>
          v < 0.2
            ? 'Near-zero λ: high variance, curve wiggles aggressively.'
            : v > 1.3
              ? 'Heavy λ: strong shrinkage flattens curve (higher bias).'
              : 'Moderate λ: smooth curve balances bias and variance.',
        plotPoints: (lam) =>
          Array.from({ length: 24 }, (_, i) => {
            const x = i / 23;
            const wiggle = Math.exp(-lam * 1.4) * 0.28 * Math.sin(x * Math.PI * 6);
            const trend = 0.5 + (0.32 / (1 + lam * 0.5)) * Math.sin(x * Math.PI * 2);
            return { x, y: Math.max(0.05, Math.min(0.95, trend + wiggle)) };
          }),
        xLabel: 'Input x',
        yLabel: 'Fitted f(x)',
      };
    case 'attention-spotlight':
      return {
        label: 'Interactive Attention Temperature',
        before: 'α = softmax( (Q·Kᵀ) / ',
        symbol: 'τ',
        after: ' )',
        min: 0.2,
        max: 3.0,
        step: 0.1,
        initial: 1.0,
        describe: (v) =>
          v < 0.5
            ? 'Low τ: razor-sharp spotlight locks ~100% onto one token.'
            : v > 2.0
              ? 'High τ: spotlight diffuses evenly across all tokens.'
              : 'Balanced τ: focuses on matching keys while preserving context.',
        plotPoints: (tau) => {
          const logits = [0.2, 0.5, 2.2, 0.9, 0.3, 0.1];
          const exps = logits.map((s) => Math.exp(s / tau));
          const sum = exps.reduce((a, b) => a + b, 0);
          return exps.map((e, i) => ({ x: i / (logits.length - 1), y: e / sum }));
        },
        xLabel: 'Token position',
        yLabel: 'Attention weight α',
      };
    case 'evaluation-roc':
      return {
        label: 'Interactive Decision Threshold',
        before: 'ŷ = 𝟙[ P(y=1|x) ≥ ',
        symbol: 'θ',
        after: ' ]',
        min: 0.1,
        max: 0.9,
        step: 0.05,
        initial: 0.5,
        describe: (v) =>
          v < 0.35
            ? 'Low threshold: high recall, more false alarms.'
            : v > 0.65
              ? 'Strict threshold: high precision, misses borderline positives.'
              : 'Balanced operating cutoff.',
        plotPoints: (thr) =>
          Array.from({ length: 20 }, (_, i) => {
            const x = i / 19;
            const tpr = 1 / (1 + Math.exp(-(x - thr) * 10));
            return { x, y: tpr };
          }),
        xLabel: 'Model score',
        yLabel: 'Alert trigger rate',
      };
    case 'scaled-attention':
    case 'softmax-explorer':
      return {
        label: 'Interactive Attention Scale / Temperature',
        before: 'α = softmax( (Q·Kᵀ) / ',
        symbol: 'τ',
        after: ' )',
        min: 0.2,
        max: 3.0,
        step: 0.1,
        initial: 1.0,
        describe: (v) =>
          v < 0.45
            ? 'Too sharp! Softmax saturates near 100% / 0% and gradients vanish.'
            : v > 2.0
              ? 'Too flat: attention diffuses evenly across irrelevant tokens.'
              : 'Healthy scale: sharp focus without killing gradient flow.',
        plotPoints: (tau) => {
          const logits = [0.2, 0.5, 2.2, 0.9, 0.3, 0.1];
          const exps = logits.map((s) => Math.exp(s / tau));
          const sum = exps.reduce((a, b) => a + b, 0);
          return exps.map((e, i) => ({ x: i / (logits.length - 1), y: e / sum }));
        },
        xLabel: 'Token index',
        yLabel: 'Probability α',
      };
    case 'positional-encoding':
      return {
        label: 'Interactive Wave Frequency',
        before: 'PE(pos, 2i) = sin( pos · ',
        symbol: 'ω',
        after: ' )',
        min: 0.2,
        max: 2.2,
        step: 0.1,
        initial: 0.8,
        describe: (v) =>
          v < 0.45
            ? 'Low frequency: smooth gradual ripple encoding long-range order.'
            : v > 1.6
              ? 'High frequency: rapid oscillations distinguishing neighboring words.'
              : 'Balanced wavelength for crisp unique position fingerprints.',
        plotPoints: (omega) =>
          Array.from({ length: 24 }, (_, i) => {
            const x = i / 23;
            return { x, y: 0.5 + 0.42 * Math.sin(x * Math.PI * 2 * omega) };
          }),
        xLabel: 'Token position',
        yLabel: 'Wave value',
      };
    case 'vector-dot-product':
      return {
        label: 'Interactive Alignment Angle',
        before: 'a·b = ‖a‖‖b‖ · cos( ',
        symbol: 'θ',
        after: '° )',
        min: 0,
        max: 180,
        step: 10,
        initial: 30,
        describe: (v) =>
          v < 45
            ? 'Strong alignment: cosine stays near +1.'
            : v > 135
              ? 'Opposite direction: dot product turns strongly negative.'
              : 'Near orthogonal: low or zero directional overlap.',
        plotPoints: (theta) =>
          Array.from({ length: 18 }, (_, i) => {
            const deg = (i / 17) * 180;
            const y = 0.5 + 0.42 * Math.cos((deg * Math.PI) / 180) * (deg <= theta ? 1 : 0.35);
            return { x: i / 17, y };
          }),
        xLabel: 'Angle 0° → 180°',
        yLabel: 'cos(θ)',
      };
    case 'rnn-bottleneck':
      return {
        label: 'Interactive Memory Retention',
        before: 'm_t = ',
        symbol: 'ρ',
        after: 'ᵗ · m₀',
        min: 0.3,
        max: 0.99,
        step: 0.03,
        initial: 0.81,
        describe: (v) =>
          v < 0.65
            ? 'Severe vanishing! Earliest words evaporate after just a few hops.'
            : v > 0.93
              ? 'Slow decay keeps memory longer—yet remains sequential on GPUs.'
              : 'Notice how multiplying ρ step by step steadily compresses old clues.',
        plotPoints: (rho) =>
          Array.from({ length: 14 }, (_, t) => ({
            x: t / 13,
            y: Math.pow(rho, t),
          })),
        xLabel: 'Sequence hop t',
        yLabel: 'Retained clue',
      };
    case 'transformer-block':
      return {
        label: 'Interactive Residual Blend',
        before: 'out = ',
        symbol: 'α',
        after: '·x + (1−α)·SubLayer(x)',
        min: 0,
        max: 1,
        step: 0.05,
        initial: 0.5,
        describe: (v) =>
          v < 0.15
            ? 'Skip nearly cut! Gradients struggle through deep stacked blocks.'
            : v > 0.85
              ? 'Almost pure identity highway: very safe gradients, minimal mixing.'
              : 'Balanced skip + transformation enables 100-layer Transformers.',
        plotPoints: (alpha) =>
          Array.from({ length: 16 }, (_, l) => ({
            x: l / 15,
            y: Math.max(0.06, Math.min(0.96, Math.pow(0.45 + alpha * 0.54, l))),
          })),
        xLabel: 'Layer depth',
        yLabel: 'Gradient flow',
      };
    case 'rl-policy':
      return {
        label: 'Interactive Bellman Discount',
        before: 'G_t = r_t + ',
        symbol: 'γ',
        after: ' · V(s_{t+1})',
        min: 0.0,
        max: 0.99,
        step: 0.03,
        initial: 0.84,
        describe: (v) =>
          v < 0.25
            ? 'Myopic agent: focuses almost exclusively on immediate reward.'
            : v > 0.85
              ? 'Far-sighted planner: values rewards many steps into the future.'
              : 'Mid-horizon discounting.',
        plotPoints: (g) =>
          Array.from({ length: 12 }, (_, k) => ({
            x: k / 11,
            y: Math.pow(g, k),
          })),
        xLabel: 'Steps into future k',
        yLabel: 'Weight γᵏ',
      };
    default:
      return {
        label: 'Interactive Smoothing / Capacity Knob',
        before: 'f_smooth(x) = (1 − ',
        symbol: 'α',
        after: ')·history + α·signal',
        min: 0.05,
        max: 0.95,
        step: 0.05,
        initial: 0.4,
        describe: (v) =>
          v < 0.25
            ? 'Heavy smoothing: filters noise, slower to react to shifts.'
            : v > 0.7
              ? 'Fast reaction: tracks sharp moves closely, retains more noise.'
              : 'Balanced signal-to-noise responsiveness.',
        plotPoints: (alpha) => {
          const raw = [0.2, 0.25, 0.22, 0.78, 0.72, 0.85, 0.65, 0.82, 0.76, 0.88];
          let level = raw[0];
          return raw.map((val, i) => {
            level = alpha * val + (1 - alpha) * level;
            return { x: i / (raw.length - 1), y: level };
          });
        },
        xLabel: 'Observation step',
        yLabel: 'Response',
      };
  }
}

export function InteractiveFormulaBar({
  sandboxKind,
  onInteract,
}: {
  sandboxKind: SandboxKind;
  onInteract?: () => void;
}) {
  const preset = getFormulaPreset(sandboxKind);
  const [value, setValue] = useState<number>(preset.initial);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; startVal: number } | null>(null);

  const clampStep = (raw: number) => {
    const clamped = Math.max(preset.min, Math.min(preset.max, raw));
    return Math.round(clamped / preset.step) * preset.step;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = { x: e.clientX, startVal: value };
    onInteract?.();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const span = preset.max - preset.min;
    const next = clampStep(dragStartRef.current.startVal + (dx / 140) * span);
    setValue(next);
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const pts = preset.plotPoints(value);
  const pathD = pts
    .map((p, i) => {
      const px = 22 + p.x * 276;
      const py = 86 - p.y * 68;
      return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      className="rounded-xl border p-4"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
          {preset.label} · Drag <span style={{ color: 'var(--accent-blue)' }}>{preset.symbol}</span> directly
        </span>
        <span className="font-mono text-xs" style={{ color: 'var(--fg-muted)' }}>
          {preset.symbol} = <strong style={{ color: 'var(--fg)' }}>{value.toFixed(2)}</strong>
        </span>
      </div>

      {/* Directly draggable variable chip embedded inside the live formula */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 font-mono text-sm sm:text-base">
        <span>{preset.before}</span>
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="inline-flex min-h-[38px] cursor-ew-resize touch-none select-none items-center gap-1 rounded-lg border-2 px-2.5 py-1 font-bold transition"
          style={{
            borderColor: 'var(--accent-blue)',
            backgroundColor: dragging ? 'var(--accent-blue)' : 'var(--accent-blue-soft)',
            color: dragging ? '#ffffff' : 'var(--accent-blue)',
          }}
          title={`Drag left or right to scrub ${preset.symbol}`}
        >
          <MoveHorizontal className="h-3.5 w-3.5" />
          <span>
            {preset.symbol}={value.toFixed(2)}
          </span>
        </button>
        <span>{preset.after}</span>
      </div>

      {/* Accessible range scrub fallback for keyboard/precision */}
      <div className="mx-auto mt-2.5 max-w-xs">
        <input
          type="range"
          min={preset.min}
          max={preset.max}
          step={preset.step}
          value={value}
          onChange={(e) => {
            setValue(parseFloat(e.target.value));
            onInteract?.();
          }}
          aria-label={`Adjust formula variable ${preset.symbol}`}
          className="studio-slider w-full"
        />
      </div>

      {/* Live responsive SVG plot directly underneath the formula */}
      <div className="mt-3 flex flex-col items-center">
        <svg viewBox="0 0 320 100" className="h-24 w-full max-w-md">
          <line x1="22" y1="86" x2="298" y2="86" stroke="var(--series-axis)" strokeWidth="1" />
          <line x1="22" y1="16" x2="22" y2="86" stroke="var(--series-axis)" strokeWidth="1" />
          <path d={pathD} fill="none" stroke="var(--accent-blue)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {pts.map((p, i) => (
            <circle
              key={i}
              cx={22 + p.x * 276}
              cy={86 - p.y * 68}
              r={i === pts.length - 1 ? 3.5 : 2}
              fill={i === pts.length - 1 ? 'var(--fg)' : 'var(--accent-blue)'}
            />
          ))}
          <text x="160" y="98" textAnchor="middle" fill="var(--fg-faint)" fontSize="8.5">
            {preset.xLabel}
          </text>
          <text x="26" y="14" fill="var(--fg-faint)" fontSize="8.5">
            {preset.yLabel}
          </text>
        </svg>
        <p className="mt-1 text-center text-xs" style={{ color: 'var(--fg-muted)' }}>
          {preset.describe(value)}
        </p>
      </div>
    </div>
  );
}
