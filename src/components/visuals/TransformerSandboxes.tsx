import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { CompanionMood } from '../../lib/companionStore';

export interface TransformerSandboxProps {
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
  breakItNonce?: number;
  onReaction?: (mood: CompanionMood, message?: string) => void;
}

/* ------------------------------------------------------------------
 * 1. Vectors & Dot Product Similarity
 * ------------------------------------------------------------------ */
export function VectorDotProductVisual({
  mode,
  visualPhase,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [angleDeg, setAngleDeg] = useState(28);
  const [lenB, setLenB] = useState(1.0);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setAngleDeg(172);
    setLenB(1.4);
    onReaction?.('diverging', 'Vectors flipped nearly opposite (cos θ ≈ −0.99)! Dot product crashed negative.');
  }, [breakItNonce, onReaction]);

  const activeAngle = mode === 'narration' ? (visualPhase === 0 ? 18 : visualPhase === 1 ? 90 : 35) : angleDeg;
  const activeLenB = mode === 'narration' ? 1.0 : lenB;
  const rad = (activeAngle * Math.PI) / 180;
  const bx = Math.cos(rad) * activeLenB;
  const by = Math.sin(rad) * activeLenB;
  const dot = bx; // Vector A is fixed at (1, 0)
  const cosine = Math.cos(rad);

  const cx = 180;
  const cy = 128;
  const scale = 84;
  const tone = cosine > 0.5 ? 'var(--ok)' : cosine < -0.2 ? 'var(--danger)' : 'var(--warn)';

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="rounded-full border px-2.5 py-1 font-semibold" style={{ borderColor: tone, color: tone }}>
          {cosine > 0.7 ? 'Strong Alignment' : cosine > 0.15 ? 'Partial Match' : Math.abs(cosine) <= 0.15 ? 'Orthogonal (Unrelated)' : 'Opposite Meaning'}
        </span>
        <div className="flex gap-3 font-mono" style={{ color: 'var(--fg-muted)' }}>
          <span>a·b = <strong style={{ color: 'var(--fg)' }}>{dot.toFixed(2)}</strong></span>
          <span>cos(θ) = <strong style={{ color: tone }}>{cosine.toFixed(2)}</strong></span>
        </div>
      </div>

      <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 360 220" className="mx-auto h-52 w-full max-w-md">
          <circle cx={cx} cy={cy} r={scale} fill="none" stroke="var(--series-grid)" strokeDasharray="4 4" />
          <line x1="30" y1={cy} x2="330" y2={cy} stroke="var(--series-axis)" />
          <line x1={cx} y1="18" x2={cx} y2="208" stroke="var(--series-axis)" />

          {/* Projection shadow of B onto A */}
          <line
            x1={cx}
            y1={cy}
            x2={cx + bx * scale}
            y2={cy}
            stroke={tone}
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.38"
          />
          <line
            x1={cx + bx * scale}
            y1={cy - by * scale}
            x2={cx + bx * scale}
            y2={cy}
            stroke="var(--fg-faint)"
            strokeDasharray="3 3"
          />

          {/* Vector A (Key) */}
          <line x1={cx} y1={cy} x2={cx + scale} y2={cy} stroke="var(--fg)" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx={cx + scale} cy={cy} r="4.5" fill="var(--fg)" />
          <text x={cx + scale + 10} y={cy + 4} fill="var(--fg)" fontSize="11" fontWeight="700">Key (a)</text>

          {/* Vector B (Query) */}
          <motion.line
            x1={cx}
            y1={cy}
            initial={false}
            animate={{ x2: cx + bx * scale, y2: cy - by * scale }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            stroke="var(--accent-blue)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <motion.circle
            initial={false}
            animate={{ cx: cx + bx * scale, cy: cy - by * scale }}
            transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            r="5.5"
            fill="var(--accent-blue)"
          />
          <text x={cx + bx * scale + 8} y={cy - by * scale - 6} fill="var(--accent-blue)" fontSize="11" fontWeight="700">
            Query (b)
          </text>
          <circle cx={cx} cy={cy} r="4" fill="var(--fg)" />
          <text x={cx + 12} y={cy - 10} fill="var(--fg-muted)" fontSize="10">{activeAngle}°</text>
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <label className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span style={{ color: 'var(--fg-muted)' }}>Angle between vectors (θ)</span>
              <span className="font-mono font-semibold">{angleDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              value={angleDeg}
              onChange={(e) => {
                const v = Number(e.target.value);
                setAngleDeg(v);
                onReaction?.(v > 140 ? 'diverging' : v < 30 ? 'celebrating' : 'exploring');
              }}
              className="studio-slider w-full"
            />
          </label>
          <label className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span style={{ color: 'var(--fg-muted)' }}>Query Length ‖b‖</span>
              <span className="font-mono font-semibold">{lenB.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={1.5}
              step={0.05}
              value={lenB}
              onChange={(e) => {
                setLenB(Number(e.target.value));
                onReaction?.('exploring');
              }}
              className="studio-slider w-full"
            />
          </label>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * 2. Matrix Multiplication as Space Transformation
 * ------------------------------------------------------------------ */
export function MatrixTransformVisual({
  mode,
  visualPhase,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [a, setA] = useState(1.2);
  const [b, setB] = useState(0.35);
  const [c, setC] = useState(0.15);
  const [d, setD] = useState(1.0);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setA(1.0);
    setB(1.0);
    setC(0.5);
    setD(0.5);
    onReaction?.('diverging', 'Determinant hit 0! The entire 2D plane squashed into a flat 1D line — information lost!');
  }, [breakItNonce, onReaction]);

  const ma = mode === 'narration' ? (visualPhase === 0 ? 1 : 1.25) : a;
  const mb = mode === 'narration' ? (visualPhase <= 1 ? 0 : 0.45) : b;
  const mc = mode === 'narration' ? (visualPhase <= 1 ? 0 : 0.15) : c;
  const md = mode === 'narration' ? 1 : d;
  const det = ma * md - mb * mc;
  const singular = Math.abs(det) < 0.08;

  const cx = 180;
  const cy = 110;
  const sc = 42;
  const tx = (x: number, y: number) => cx + (ma * x + mb * y) * sc;
  const ty = (x: number, y: number) => cy - (mc * x + md * y) * sc;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className="rounded-full border px-2.5 py-1 font-semibold"
          style={{
            borderColor: singular ? 'var(--danger)' : 'var(--accent-blue)',
            color: singular ? 'var(--danger)' : 'var(--accent-blue)',
          }}
        >
          {singular ? 'Singular Squash! det(A) ≈ 0' : 'Invertible Space Warp'}
        </span>
        <span className="font-mono" style={{ color: 'var(--fg-muted)' }}>
          det(A) = <strong style={{ color: singular ? 'var(--danger)' : 'var(--fg)' }}>{det.toFixed(2)}</strong>
        </span>
      </div>

      <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 360 220" className="mx-auto h-52 w-full max-w-md">
          {/* Warped grid */}
          {[-2, -1, 0, 1, 2].map((k) => (
            <g key={k}>
              <line
                x1={tx(k, -2)}
                y1={ty(k, -2)}
                x2={tx(k, 2)}
                y2={ty(k, 2)}
                stroke={k === 0 ? 'var(--series-axis)' : 'var(--series-grid)'}
                strokeWidth={k === 0 ? 1.4 : 1}
              />
              <line
                x1={tx(-2, k)}
                y1={ty(-2, k)}
                x2={tx(2, k)}
                y2={ty(2, k)}
                stroke={k === 0 ? 'var(--series-axis)' : 'var(--series-grid)'}
                strokeWidth={k === 0 ? 1.4 : 1}
              />
            </g>
          ))}
          {/* Unit square area */}
          <polygon
            points={`${tx(0, 0)},${ty(0, 0)} ${tx(1, 0)},${ty(1, 0)} ${tx(1, 1)},${ty(1, 1)} ${tx(0, 1)},${ty(0, 1)}`}
            fill={singular ? 'var(--danger-soft)' : 'var(--accent-blue-soft)'}
            stroke={singular ? 'var(--danger)' : 'var(--accent-blue)'}
            strokeWidth="1.5"
          />
          {/* Basis vectors i-hat & j-hat */}
          <line x1={cx} y1={cy} x2={tx(1, 0)} y2={ty(1, 0)} stroke="var(--ok)" strokeWidth="3" strokeLinecap="round" />
          <line x1={cx} y1={cy} x2={tx(0, 1)} y2={ty(0, 1)} stroke="var(--warn)" strokeWidth="3" strokeLinecap="round" />
          <text x={tx(1, 0) + 6} y={ty(1, 0) + 4} fill="var(--ok)" fontSize="10.5" fontWeight="700">î</text>
          <text x={tx(0, 1) + 6} y={ty(0, 1) + 4} fill="var(--warn)" fontSize="10.5" fontWeight="700">ĵ</text>
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid grid-cols-2 gap-3 rounded-xl border p-4 text-xs sm:grid-cols-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          {[
            { label: 'a (îₓ)', val: a, set: setA },
            { label: 'b (ĵₓ)', val: b, set: setB },
            { label: 'c (îᵧ)', val: c, set: setC },
            { label: 'd (ĵᵧ)', val: d, set: setD },
          ].map((ctrl) => (
            <label key={ctrl.label} className="space-y-1">
              <div className="flex justify-between font-mono">
                <span style={{ color: 'var(--fg-muted)' }}>{ctrl.label}</span>
                <strong>{ctrl.val.toFixed(2)}</strong>
              </div>
              <input
                type="range"
                min={-1.5}
                max={1.5}
                step={0.05}
                value={ctrl.val}
                onChange={(e) => {
                  ctrl.set(Number(e.target.value));
                  onReaction?.('exploring');
                }}
                className="studio-slider w-full"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * 3. Softmax & Temperature Explorer
 * ------------------------------------------------------------------ */
const RAW_LOGITS = [
  { label: 'cat', val: 2.8 },
  { label: 'dog', val: 1.7 },
  { label: 'fox', val: 0.9 },
  { label: 'car', val: -0.6 },
];

export function SoftmaxExplorerVisual({
  mode,
  visualPhase,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [temp, setTemp] = useState(1.0);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setTemp(0.12);
    onReaction?.('diverging', 'Temperature collapsed to 0.12 — Softmax snapped into a rigid 100% winner-takes-all spike!');
  }, [breakItNonce, onReaction]);

  const activeT = mode === 'narration' ? (visualPhase === 0 ? 1.8 : visualPhase === 1 ? 1.0 : 0.45) : temp;
  const probs = useMemo(() => {
    const scaled = RAW_LOGITS.map((l) => l.val / Math.max(0.08, activeT));
    const maxS = Math.max(...scaled);
    const exps = scaled.map((s) => Math.exp(s - maxS));
    const sum = exps.reduce((acc, v) => acc + v, 0);
    return exps.map((e) => e / sum);
  }, [activeT]);

  const entropyPct = Math.round(
    (-probs.reduce((acc, p) => acc + (p > 1e-6 ? p * Math.log(p) : 0), 0) / Math.log(probs.length)) * 100,
  );

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono" style={{ color: 'var(--fg-muted)' }}>
          Temperature τ = <strong style={{ color: 'var(--fg)' }}>{activeT.toFixed(2)}</strong>
        </span>
        <span className="rounded-full border px-2.5 py-0.5 font-mono text-[11px]" style={{ borderColor: 'var(--border-strong)' }}>
          Spread / Entropy: {entropyPct}%
        </span>
      </div>

      <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <div className="space-y-3">
          {RAW_LOGITS.map((item, i) => {
            const pct = Math.round(probs[i] * 100);
            const isTop = i === 0;
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span>
                    <strong>{item.label}</strong>{' '}
                    <span style={{ color: 'var(--fg-faint)' }}>(logit {item.val.toFixed(1)})</span>
                  </span>
                  <strong style={{ color: isTop ? 'var(--accent-blue)' : 'var(--fg)' }}>{pct}%</strong>
                </div>
                <div className="h-5 w-full overflow-hidden rounded-lg" style={{ backgroundColor: 'var(--ring-track)' }}>
                  <motion.div
                    initial={false}
                    animate={{ width: `${Math.max(2, pct)}%` }}
                    transition={{ type: 'spring', stiffness: 200, damping: 24 }}
                    className="h-full rounded-lg"
                    style={{
                      backgroundColor: isTop
                        ? activeT < 0.25
                          ? 'var(--danger)'
                          : 'var(--accent-blue)'
                        : 'var(--series-secondary)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {mode === 'sandbox' && (
        <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="mb-1.5 flex justify-between text-xs font-medium">
            <span style={{ color: 'var(--fg-muted)' }}>Temperature (τ)</span>
            <span className="font-mono font-semibold">{temp.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.12}
            max={3.5}
            step={0.05}
            value={temp}
            onChange={(e) => {
              const v = Number(e.target.value);
              setTemp(v);
              onReaction?.(v < 0.25 ? 'diverging' : 'exploring');
            }}
            className="studio-slider w-full"
          />
          <div className="mt-1 flex justify-between text-[11px]" style={{ color: 'var(--fg-faint)' }}>
            <span>0.12 (Rigid One-Hot)</span>
            <span>1.0 (Standard)</span>
            <span>3.5 (Flat Uniform)</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * 4. Embeddings & Tokenization
 * ------------------------------------------------------------------ */
const EMBEDDING_POINTS = [
  { word: 'king', x: 76, y: 34, group: 'Royalty' },
  { word: 'queen', x: 82, y: 66, group: 'Royalty' },
  { word: 'prince', x: 64, y: 38, group: 'Royalty' },
  { word: 'man', x: 34, y: 34, group: 'Person' },
  { word: 'woman', x: 38, y: 66, group: 'Person' },
  { word: 'cat', x: 24, y: 84, group: 'Animal' },
  { word: 'dog', x: 34, y: 88, group: 'Animal' },
];

const SAMPLE_SENTENCES = [
  'Transformers attend everywhere at once',
  'Unbelievable tokenization works smoothly',
  'King minus man plus woman equals queen',
];

function mockTokenize(text: string): { tok: string; id: number }[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const out: { tok: string; id: number }[] = [];
  for (const w of words) {
    if (w.length > 9) {
      out.push({ tok: w.slice(0, 5), id: (w.charCodeAt(0) * 31 + 101) % 9999 });
      out.push({ tok: '##' + w.slice(5), id: (w.charCodeAt(5) * 47 + 307) % 9999 });
    } else {
      let h = 17;
      for (let i = 0; i < w.length; i++) h = (h * 31 + w.charCodeAt(i)) % 9999;
      out.push({ tok: w, id: h });
    }
  }
  return out;
}

export function EmbeddingsTokenizerVisual({
  mode,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [showVectorMath, setShowVectorMath] = useState(true);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setSentenceIdx(1);
    setShowVectorMath(false);
    onReaction?.('diverging', 'Long unfamiliar words shatter into subword pieces — embedding tables must cover every shard!');
  }, [breakItNonce, onReaction]);

  const tokens = useMemo(() => mockTokenize(SAMPLE_SENTENCES[sentenceIdx]), [sentenceIdx]);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap gap-1.5">
        {mode === 'sandbox' &&
          SAMPLE_SENTENCES.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSentenceIdx(i);
                onReaction?.('exploring');
              }}
              className="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition"
              style={{
                borderColor: sentenceIdx === i ? 'var(--accent-blue)' : 'var(--border)',
                backgroundColor: sentenceIdx === i ? 'var(--accent-blue-soft)' : 'var(--surface)',
                color: sentenceIdx === i ? 'var(--accent-blue)' : 'var(--fg-muted)',
              }}
            >
              Sample {i + 1}
            </button>
          ))}
      </div>

      {/* Subword Token Chips */}
      <div className="flex flex-wrap gap-2 rounded-xl border p-3.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        {tokens.map((t, i) => (
          <div
            key={`${t.tok}-${i}`}
            className="rounded-lg border px-2.5 py-1.5 text-center"
            style={{
              borderColor: t.tok.startsWith('##') ? 'var(--warn)' : 'var(--border-strong)',
              backgroundColor: t.tok.startsWith('##') ? 'var(--warn-soft)' : 'var(--surface)',
            }}
          >
            <div className="font-mono text-xs font-semibold">{t.tok}</div>
            <div className="font-mono text-[9.5px]" style={{ color: 'var(--fg-faint)' }}>
              id:{t.id}
            </div>
          </div>
        ))}
      </div>

      {/* Semantic Embedding Map */}
      <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <div className="mb-1 flex items-center justify-between text-[10.5px]" style={{ color: 'var(--fg-muted)' }}>
          <span>2D Semantic Neighborhood</span>
          {mode === 'sandbox' && (
            <button
              type="button"
              onClick={() => setShowVectorMath((v) => !v)}
              className="font-semibold underline underline-offset-2"
              style={{ color: 'var(--accent-blue)' }}
            >
              {showVectorMath ? 'Hide' : 'Show'} King − Man + Woman
            </button>
          )}
        </div>
        <svg viewBox="0 0 320 140" className="h-36 w-full">
          {showVectorMath && (
            <>
              <line x1={34 * 3.1} y1={34 * 1.3} x2={38 * 3.1} y2={66 * 1.3} stroke="var(--accent-blue)" strokeWidth="2" strokeDasharray="4 3" />
              <line x1={76 * 3.1} y1={34 * 1.3} x2={82 * 3.1} y2={66 * 1.3} stroke="var(--ok)" strokeWidth="2.4" />
            </>
          )}
          {EMBEDDING_POINTS.map((p) => (
            <g key={p.word} transform={`translate(${p.x * 3.1}, ${p.y * 1.3})`}>
              <circle r="5" fill={p.group === 'Royalty' ? 'var(--ok)' : p.group === 'Animal' ? 'var(--warn)' : 'var(--accent-blue)'} />
              <text x="8" y="4" fill="var(--fg)" fontSize="10.5" fontWeight="600">{p.word}</text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
 * 5. Why RNNs Bottlenecked (Sequential vs Parallel)
 * ------------------------------------------------------------------ */
export function RnnBottleneckVisual({
  mode,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [seqLen, setSeqLen] = useState(8);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setSeqLen(24);
    onReaction?.('diverging', 'At 24 sequential hops, token #1 loses over 92% of its memory signal inside the RNN chain!');
  }, [breakItNonce, onReaction]);

  const memoryAtEnd = Math.round(Math.pow(0.84, seqLen - 1) * 100);
  const visibleNodes = Math.min(10, seqLen);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono" style={{ color: 'var(--fg-muted)' }}>
          Sequence Length: <strong style={{ color: 'var(--fg)' }}>{seqLen} tokens</strong>
        </span>
        <span
          className="rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold"
          style={{
            borderColor: memoryAtEnd < 18 ? 'var(--danger)' : 'var(--warn)',
            color: memoryAtEnd < 18 ? 'var(--danger)' : 'var(--warn)',
          }}
        >
          RNN memory of word #1: {memoryAtEnd}% · Attention: 100% (1 hop)
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--warn)', backgroundColor: 'var(--canvas-bg)' }}>
          <div className="mb-2 text-[11px] font-semibold uppercase" style={{ color: 'var(--warn)' }}>
            RNN · Sequential ({seqLen} steps)
          </div>
          <div className="flex flex-wrap items-center gap-1.5 py-2">
            {Array.from({ length: visibleNodes }, (_, i) => {
              const strength = Math.pow(0.82, i);
              return (
                <div key={i} className="flex items-center gap-1">
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-mono font-bold"
                    style={{
                      borderColor: 'var(--warn)',
                      backgroundColor: 'var(--warn)',
                      color: '#000',
                      opacity: Math.max(0.14, strength),
                    }}
                  >
                    t{i + 1}
                  </span>
                  {i < visibleNodes - 1 && <span style={{ color: 'var(--warn)' }}>→</span>}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            Every word must wait for the previous hidden state, compressing early context through one narrow bottleneck.
          </p>
        </div>

        <div className="rounded-xl border p-3.5" style={{ borderColor: 'var(--accent-blue)', backgroundColor: 'var(--canvas-bg)' }}>
          <div className="mb-2 text-[11px] font-semibold uppercase" style={{ color: 'var(--accent-blue)' }}>
            Self-Attention · Parallel (1 hop)
          </div>
          <svg viewBox="0 0 240 66" className="h-16 w-full">
            {[20, 68, 116, 164, 212].map((x, i) => (
              <g key={x}>
                {i > 0 && (
                  <path
                    d={`M 20 46 Q ${(20 + x) / 2} ${8 + i * 2}, ${x} 46`}
                    fill="none"
                    stroke="var(--accent-blue)"
                    strokeWidth="2"
                    opacity="0.75"
                  />
                )}
                <circle cx={x} cy="46" r="10" fill="var(--accent-blue)" />
                <text x={x} y="49.5" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="700">t{i + 1}</text>
              </g>
            ))}
          </svg>
          <p className="mt-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            Every token reads all other tokens directly in a single parallel GPU matrix multiply.
          </p>
        </div>
      </div>

      {mode === 'sandbox' && (
        <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="mb-1.5 flex justify-between text-xs font-medium">
            <span style={{ color: 'var(--fg-muted)' }}>Sequence Length (Distance to Word #1)</span>
            <span className="font-mono font-semibold">{seqLen} tokens</span>
          </div>
          <input
            type="range"
            min={3}
            max={28}
            value={seqLen}
            onChange={(e) => {
              const v = Number(e.target.value);
              setSeqLen(v);
              onReaction?.(v >= 18 ? 'diverging' : 'exploring');
            }}
            className="studio-slider w-full"
          />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * 6. Scaled Dot-Product Attention (1 / sqrt(d_k))
 * ------------------------------------------------------------------ */
export function ScaledAttentionVisual({
  mode,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [dk, setDk] = useState(64);
  const [scaled, setScaled] = useState(true);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setDk(512);
    setScaled(false);
    onReaction?.('diverging', 'Unscaled d_k = 512 blew up variance! Softmax saturated to 100% / 0% and gradient vanished.');
  }, [breakItNonce, onReaction]);

  const rawScores = [-0.4, 0.2, 0.9, -0.1];
  const factor = scaled ? 1 : Math.sqrt(dk);
  const logits = rawScores.map((r) => r * factor);
  const maxL = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(Math.max(-40, l - maxL)));
  const sum = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / sum);
  const peak = Math.max(...probs);
  const gradHealth = Math.max(1, Math.round(4 * peak * (1 - peak) * 100));

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className="rounded-full border px-2.5 py-1 font-semibold"
          style={{
            borderColor: peak > 0.97 ? 'var(--danger)' : 'var(--ok)',
            color: peak > 0.97 ? 'var(--danger)' : 'var(--ok)',
          }}
        >
          {peak > 0.97 ? 'Softmax Saturated · Dead Gradient!' : 'Healthy Trainable Variance ≈ 1'}
        </span>
        <span className="font-mono" style={{ color: 'var(--fg-muted)' }}>
          Peak: <strong>{Math.round(peak * 100)}%</strong> · Gradient Flow: <strong>{gradHealth}%</strong>
        </span>
      </div>

      <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <div className="space-y-2.5">
          {probs.map((p, i) => (
            <div key={i} className="space-y-0.5 text-xs font-mono">
              <div className="flex justify-between">
                <span>Key {i + 1}</span>
                <strong>{Math.round(p * 100)}%</strong>
              </div>
              <div className="h-4 overflow-hidden rounded-md" style={{ backgroundColor: 'var(--ring-track)' }}>
                <motion.div
                  initial={false}
                  animate={{ width: `${Math.max(2, Math.round(p * 100))}%` }}
                  className="h-full rounded-md"
                  style={{ backgroundColor: peak > 0.97 ? 'var(--danger)' : 'var(--accent-blue)' }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col justify-center rounded-xl border p-4 text-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
          <div className="text-[10.5px] font-semibold uppercase" style={{ color: 'var(--fg-muted)' }}>
            Score Std. Deviation
          </div>
          <div className="mt-1 font-mono text-2xl font-bold" style={{ color: scaled ? 'var(--ok)' : 'var(--danger)' }}>
            {scaled ? '1.00' : Math.sqrt(dk).toFixed(1)}
          </div>
          <div className="mt-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            {scaled ? `Dividing by √${dk} = ${Math.sqrt(dk).toFixed(1)} keeps variance steady.` : `Raw dot products explode ${Math.sqrt(dk).toFixed(1)}× wider!`}
          </div>
        </div>
      </div>

      {mode === 'sandbox' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <label className="min-w-[180px] flex-1 space-y-1 text-xs">
            <div className="flex justify-between font-mono">
              <span style={{ color: 'var(--fg-muted)' }}>Head Dimension (d_k)</span>
              <strong>{dk}</strong>
            </div>
            <input
              type="range"
              min={4}
              max={512}
              step={4}
              value={dk}
              onChange={(e) => {
                setDk(Number(e.target.value));
                onReaction?.(!scaled && Number(e.target.value) > 128 ? 'diverging' : 'exploring');
              }}
              className="studio-slider w-full"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const next = !scaled;
              setScaled(next);
              onReaction?.(next ? 'celebrating' : 'diverging');
            }}
            className={scaled ? 'studio-btn-primary min-h-[42px] rounded-xl px-4 text-xs font-semibold' : 'min-h-[42px] rounded-xl border-2 px-4 text-xs font-bold'}
            style={!scaled ? { borderColor: 'var(--danger)', backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' } : undefined}
          >
            {scaled ? 'Scaling ON (÷ √d_k)' : 'Scaling OFF (Broken!)'}
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * 7. Multi-Head Attention (Parallel Perspectives)
 * ------------------------------------------------------------------ */
const MHA_TOKENS = ['The', 'tired', 'chef', 'tasted', 'it', 'because', 'she', 'cooked'];
const MHA_HEADS = [
  { id: 'pronoun', label: 'Head 1 · Pronoun', from: 6, to: 2, note: 'Links "she" directly back to "chef".', color: 'var(--accent-blue)' },
  { id: 'action', label: 'Head 2 · Action', from: 7, to: 4, note: 'Connects verb "cooked" to object "it".', color: 'var(--ok)' },
  { id: 'modifier', label: 'Head 3 · Adjective', from: 2, to: 1, note: 'Attaches descriptor "tired" to "chef".', color: 'var(--warn)' },
  { id: 'clause', label: 'Head 4 · Cause', from: 5, to: 3, note: 'Bridges "because" to main action "tasted".', color: 'var(--fg)' },
];

export function MultiHeadAttentionVisual({
  mode,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [selectedHead, setSelectedHead] = useState<'all' | string>('all');
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setCollapsed(true);
    setSelectedHead('all');
    onReaction?.('diverging', 'All 4 heads collapsed to the exact same link — wasting 75% of the Transformer’s capacity!');
  }, [breakItNonce, onReaction]);

  const tx = (i: number) => 28 + (i / (MHA_TOKENS.length - 1)) * 344;

  return (
    <div className="flex flex-col gap-3.5">
      {mode === 'sandbox' && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedHead('all');
              setCollapsed(false);
              onReaction?.('celebrating');
            }}
            className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
            style={{
              borderColor: selectedHead === 'all' && !collapsed ? 'var(--accent)' : 'var(--border)',
              backgroundColor: selectedHead === 'all' && !collapsed ? 'var(--accent)' : 'var(--surface)',
              color: selectedHead === 'all' && !collapsed ? 'var(--accent-fg)' : 'var(--fg-muted)',
            }}
          >
            All 4 Heads
          </button>
          {MHA_HEADS.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                setSelectedHead(h.id);
                setCollapsed(false);
                onReaction?.('exploring');
              }}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium"
              style={{
                borderColor: selectedHead === h.id ? h.color : 'var(--border)',
                color: selectedHead === h.id ? h.color : 'var(--fg-muted)',
              }}
            >
              {h.label}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-xl border p-3.5" style={{ borderColor: collapsed ? 'var(--danger)' : 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 400 132" className="h-32 w-full">
          {MHA_HEADS.map((h, idx) => {
            const visible = selectedHead === 'all' || selectedHead === h.id;
            if (!visible) return null;
            const from = collapsed ? 6 : h.from;
            const to = collapsed ? 2 : h.to;
            const arcH = 22 + idx * 14;
            return (
              <path
                key={h.id}
                d={`M ${tx(from)} 92 Q ${(tx(from) + tx(to)) / 2} ${92 - arcH}, ${tx(to)} 92`}
                fill="none"
                stroke={collapsed ? 'var(--danger)' : h.color}
                strokeWidth={selectedHead === h.id ? 3.4 : 2.3}
                strokeLinecap="round"
                opacity={collapsed ? 0.45 : 0.9}
              />
            );
          })}
          {MHA_TOKENS.map((tok, i) => (
            <g key={tok} transform={`translate(${tx(i)}, 102)`}>
              <rect x="-21" y="-10" width="42" height="22" rx="6" fill="var(--surface)" stroke="var(--border-strong)" />
              <text textAnchor="middle" y="4" fill="var(--fg)" fontSize="9.5" fontWeight="600">{tok}</text>
            </g>
          ))}
        </svg>
        <p className="mt-1 text-center text-xs" style={{ color: collapsed ? 'var(--danger)' : 'var(--fg-muted)' }}>
          {collapsed
            ? 'Head Collapse: Every head stares at "she → chef", missing actions, modifiers, and clause structure.'
            : selectedHead === 'all'
              ? 'Each head focuses on a distinct linguistic relationship simultaneously before concatenating.'
              : MHA_HEADS.find((h) => h.id === selectedHead)?.note}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
 * 8. Positional Encoding (Sine / Cosine Wave Visualizer)
 * ------------------------------------------------------------------ */
export function PositionalEncodingVisual({
  mode,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [pos, setPos] = useState(5);
  const [amplitude, setAmplitude] = useState(1.0);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setAmplitude(0);
    onReaction?.('diverging', 'Positional waves dropped to 0! "Dog bites man" and "Man bites dog" are now mathematically identical!');
  }, [breakItNonce, onReaction]);

  const freqs = [0.25, 0.55, 1.15];
  const wavePath = (freq: number, isCos: boolean) =>
    Array.from({ length: 64 }, (_, i) => {
      const p = (i / 63) * 16;
      const y = 60 - amplitude * (isCos ? Math.cos(p * freq) : Math.sin(p * freq)) * 38;
      return `${i === 0 ? 'M' : 'L'} ${(16 + (i / 63) * 328).toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');

  const markerX = 16 + (pos / 16) * 328;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono" style={{ color: 'var(--fg-muted)' }}>
          Token Position <strong style={{ color: 'var(--fg)' }}>pos = {pos}</strong>
        </span>
        <span
          className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
          style={{
            borderColor: amplitude < 0.05 ? 'var(--danger)' : 'var(--accent-blue)',
            color: amplitude < 0.05 ? 'var(--danger)' : 'var(--accent-blue)',
          }}
        >
          {amplitude < 0.05 ? 'Order Blind! (Zero PE)' : 'Unique Wave Fingerprint'}
        </span>
      </div>

      <div className="rounded-xl border p-3" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 360 120" className="h-32 w-full">
          <line x1="16" y1="60" x2="344" y2="60" stroke="var(--series-grid)" />
          <path d={wavePath(freqs[0], false)} fill="none" stroke="var(--accent-blue)" strokeWidth="2.2" />
          <path d={wavePath(freqs[1], true)} fill="none" stroke="var(--ok)" strokeWidth="1.9" strokeDasharray="5 3" />
          <path d={wavePath(freqs[2], false)} fill="none" stroke="var(--warn)" strokeWidth="1.5" opacity="0.8" />
          <line x1={markerX} y1="12" x2={markerX} y2="108" stroke="var(--fg)" strokeWidth="1.5" strokeDasharray="3 3" />
          {freqs.map((f, idx) => {
            const val = idx === 1 ? Math.cos(pos * f) : Math.sin(pos * f);
            return (
              <circle
                key={f}
                cx={markerX}
                cy={60 - amplitude * val * 38}
                r="4.5"
                fill={idx === 0 ? 'var(--accent-blue)' : idx === 1 ? 'var(--ok)' : 'var(--warn)'}
              />
            );
          })}
        </svg>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center font-mono text-[10.5px]">
          <div className="rounded-lg border py-1" style={{ borderColor: 'var(--border)' }}>
            sin(slow): {(amplitude * Math.sin(pos * freqs[0])).toFixed(2)}
          </div>
          <div className="rounded-lg border py-1" style={{ borderColor: 'var(--border)' }}>
            cos(mid): {(amplitude * Math.cos(pos * freqs[1])).toFixed(2)}
          </div>
          <div className="rounded-lg border py-1" style={{ borderColor: 'var(--border)' }}>
            sin(fast): {(amplitude * Math.sin(pos * freqs[2])).toFixed(2)}
          </div>
        </div>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between font-mono">
              <span style={{ color: 'var(--fg-muted)' }}>Token Position (pos)</span>
              <strong>{pos}</strong>
            </div>
            <input type="range" min={0} max={16} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="studio-slider w-full" />
          </label>
          <label className="space-y-1 text-xs">
            <div className="flex justify-between font-mono">
              <span style={{ color: 'var(--fg-muted)' }}>Wave Amplitude</span>
              <strong>{amplitude.toFixed(2)}</strong>
            </div>
            <input
              type="range"
              min={0}
              max={1.2}
              step={0.1}
              value={amplitude}
              onChange={(e) => {
                const v = Number(e.target.value);
                setAmplitude(v);
                onReaction?.(v === 0 ? 'diverging' : 'exploring');
              }}
              className="studio-slider w-full"
            />
          </label>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------
 * 9. Full Transformer Block (Encoder vs Decoder, Mask, Residual, LayerNorm)
 * ------------------------------------------------------------------ */
export function TransformerBlockVisual({
  mode,
  breakItNonce = 0,
  onReaction,
}: TransformerSandboxProps) {
  const [role, setRole] = useState<'encoder' | 'decoder'>('decoder');
  const [causalMask, setCausalMask] = useState(true);
  const [residualOn, setResidualOn] = useState(true);
  const [layerNormOn, setLayerNormOn] = useState(true);

  useEffect(() => {
    if (breakItNonce === 0) return;
    setRole('decoder');
    setCausalMask(false);
    setResidualOn(false);
    setLayerNormOn(false);
    onReaction?.('diverging', 'No Mask, no Residual, no LayerNorm! Future tokens leaked and deep gradients collapsed!');
  }, [breakItNonce, onReaction]);

  const healthy = residualOn && layerNormOn && (role === 'encoder' || causalMask);
  const gradScore = (residualOn ? 55 : 12) + (layerNormOn ? 40 : 10);

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          {(['encoder', 'decoder'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRole(r);
                onReaction?.('exploring');
              }}
              className="rounded-md px-3 py-1 font-semibold capitalize"
              style={{
                backgroundColor: role === r ? 'var(--accent)' : 'transparent',
                color: role === r ? 'var(--accent-fg)' : 'var(--fg-muted)',
              }}
            >
              {r}
            </button>
          ))}
        </div>
        <span
          className="rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold"
          style={{ borderColor: healthy ? 'var(--ok)' : 'var(--danger)', color: healthy ? 'var(--ok)' : 'var(--danger)' }}
        >
          Gradient Health: {Math.min(100, gradScore)}%
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
        {/* Interactive Architecture Stack */}
        <div className="flex flex-col items-center gap-2 rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
          <div className="w-full max-w-[240px] rounded-xl border px-3 py-2 text-center text-xs font-semibold" style={{ borderColor: layerNormOn ? 'var(--ok)' : 'var(--danger)', backgroundColor: layerNormOn ? 'var(--ok-soft)' : 'var(--danger-soft)' }}>
            {layerNormOn ? 'LayerNorm + Add (Stable)' : 'No LayerNorm (Drifting!)'}
          </div>
          <div className="w-full max-w-[240px] rounded-xl border px-3 py-2.5 text-center text-xs font-semibold" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}>
            Position-wise Feed-Forward (MLP)
          </div>
          <div className="w-full max-w-[240px] rounded-xl border px-3 py-2 text-center text-xs font-semibold" style={{ borderColor: residualOn ? 'var(--ok)' : 'var(--danger)', backgroundColor: residualOn ? 'var(--ok-soft)' : 'var(--danger-soft)' }}>
            {residualOn ? 'Residual Skip Highway (+ x)' : 'Skip Cut! (Vanishing Grad)'}
          </div>
          <div className="w-full max-w-[240px] rounded-xl border px-3 py-2.5 text-center text-xs font-semibold" style={{ borderColor: 'var(--accent-blue)', backgroundColor: 'var(--accent-blue-soft)', color: 'var(--accent-blue)' }}>
            {role === 'decoder'
              ? causalMask
                ? 'Masked Multi-Head Self-Attention'
                : 'UNMASKED Attention (Future Leak!)'
              : 'Bidirectional Multi-Head Self-Attention'}
          </div>
        </div>

        {/* Causal Mask Preview Matrix */}
        <div className="flex flex-col justify-between rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
          <div className="mb-2 text-[11px] font-semibold uppercase" style={{ color: 'var(--fg-muted)' }}>
            {role === 'decoder' ? 'Decoder Causal Mask (4×4)' : 'Encoder Sees Full Context'}
          </div>
          <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px]">
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => {
                const blocked = role === 'decoder' && causalMask && c > r;
                const leak = role === 'decoder' && !causalMask && c > r;
                return (
                  <div
                    key={`${r}-${c}`}
                    className="flex h-9 items-center justify-center rounded-md border font-semibold"
                    style={{
                      borderColor: leak ? 'var(--danger)' : blocked ? 'var(--border)' : 'var(--accent-blue)',
                      backgroundColor: leak ? 'var(--danger-soft)' : blocked ? 'var(--surface)' : 'var(--accent-blue-soft)',
                      color: leak ? 'var(--danger)' : blocked ? 'var(--fg-faint)' : 'var(--accent-blue)',
                    }}
                  >
                    {blocked ? '−∞' : leak ? 'LEAK' : 'OK'}
                  </div>
                );
              }),
            )}
          </div>

          {mode === 'sandbox' && (
            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              {role === 'decoder' && (
                <button
                  type="button"
                  onClick={() => setCausalMask((v) => !v)}
                  className="rounded-lg border px-2.5 py-1 font-semibold"
                  style={{ borderColor: causalMask ? 'var(--ok)' : 'var(--danger)' }}
                >
                  Mask: {causalMask ? 'ON' : 'OFF'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setResidualOn((v) => !v)}
                className="rounded-lg border px-2.5 py-1 font-semibold"
                style={{ borderColor: residualOn ? 'var(--ok)' : 'var(--danger)' }}
              >
                Skip: {residualOn ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setLayerNormOn((v) => !v)}
                className="rounded-lg border px-2.5 py-1 font-semibold"
                style={{ borderColor: layerNormOn ? 'var(--ok)' : 'var(--danger)' }}
              >
                Norm: {layerNormOn ? 'ON' : 'OFF'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
