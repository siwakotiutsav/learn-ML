import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';

interface AttentionTransformersVisualProps {
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
}

const BASE_TOKENS = ['The', 'trophy', 'did', 'not', 'fit', 'in', 'the', 'suitcase', 'because', 'it', 'was', 'too'];

/** Hand-crafted geometric Q·K raw similarity matrix capturing semantic resolution */
function rawAttentionScores(
  queryIdx: number,
  ending: 'big' | 'small',
  tokenCount: number,
): number[] {
  const scores = Array<number>(tokenCount).fill(0.15);
  scores[queryIdx] = 0.75; // gentle self-context

  const lastIdx = tokenCount - 1; // "big" or "small"
  if (queryIdx === 9) {
    // "it" — coreference spotlight shifts cleanly based on "big" vs "small"!
    scores[1] = ending === 'big' ? 3.25 : 0.75; // trophy
    scores[7] = ending === 'small' ? 3.25 : 0.85; // suitcase
    scores[lastIdx] = 1.95; // big/small clue
    scores[4] = 1.1; // fit
  } else if (queryIdx === lastIdx) {
    scores[9] = 2.6; // it
    scores[1] = ending === 'big' ? 2.4 : 0.6;
    scores[7] = ending === 'small' ? 2.4 : 0.6;
  } else if (queryIdx === 4) {
    // "fit" links trophy + suitcase + not
    scores[1] = 2.4;
    scores[7] = 2.3;
    scores[3] = 1.6;
  } else if (queryIdx === 1) {
    // "trophy"
    scores[4] = 1.9;
    scores[9] = ending === 'big' ? 2.6 : 0.8;
    scores[lastIdx] = ending === 'big' ? 2.1 : 0.5;
  } else if (queryIdx === 7) {
    // "suitcase"
    scores[4] = 1.85;
    scores[9] = ending === 'small' ? 2.6 : 0.8;
    scores[lastIdx] = ending === 'small' ? 2.1 : 0.5;
  } else {
    // Nearby syntactic neighbors glow moderately
    if (queryIdx > 0) scores[queryIdx - 1] = 1.6;
    if (queryIdx < tokenCount - 1) scores[queryIdx + 1] = 1.8;
  }

  return scores;
}

function softmaxWithTemp(scores: number[], temp: number): number[] {
  const safeT = Math.max(0.15, temp);
  const scaled = scores.map((s) => s / safeT);
  const maxS = Math.max(...scaled);
  const exps = scaled.map((s) => Math.exp(s - maxS));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

export function AttentionTransformersVisual({
  mode,
  visualPhase,
}: AttentionTransformersVisualProps) {
  const [selectedQueryIdx, setSelectedQueryIdx] = useState<number>(9); // "it"
  const [ending, setEnding] = useState<'big' | 'small'>('big');
  const [temperature, setTemperature] = useState<number>(0.75);

  const activeQuery = mode === 'narration' ? (visualPhase === 1 ? 4 : 9) : selectedQueryIdx;
  const activeEnding = mode === 'narration' ? 'big' : ending;
  const activeTemp = mode === 'narration' ? (visualPhase <= 2 ? 1.15 : 0.65) : temperature;

  const tokens = useMemo(() => [...BASE_TOKENS, activeEnding], [activeEnding]);

  const weights = useMemo(() => {
    const raw = rawAttentionScores(activeQuery, activeEnding, tokens.length);
    return softmaxWithTemp(raw, activeTemp);
  }, [activeQuery, activeEnding, tokens.length, activeTemp]);

  const focusTokens = [1, 4, 7, 9, 12]; // trophy, fit, suitcase, it, big/small for compact matrix
  const matrixRows = useMemo(
    () =>
      focusTokens.map((qIdx) => {
        const w = softmaxWithTemp(rawAttentionScores(qIdx, activeEnding, tokens.length), activeTemp);
        return focusTokens.map((kIdx) => w[kIdx]);
      }),
    [activeEnding, activeTemp, tokens.length],
  );

  // SVG spotlight arc layout
  const W = 680;
  const H = 185;
  const tokenX = (idx: number) => 34 + (idx / (tokens.length - 1)) * (W - 68);
  const topY = 44;
  const bottomY = 148;

  const topWinnerIdx = weights.indexOf(Math.max(...weights));

  return (
    <div className="flex flex-col gap-4">
      {/* Status & Ending Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-medium text-cyan-200">
            Query Spotlight: &ldquo;{tokens[activeQuery]}&rdquo;
          </span>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-emerald-200">
            Strongest Match: <strong>&ldquo;{tokens[topWinnerIdx]}&rdquo;</strong> ({Math.round(weights[topWinnerIdx] * 100)}%)
          </span>
        </div>

        {mode === 'sandbox' && (
          <div className="inline-flex rounded-lg border border-slate-700/80 bg-slate-900/80 p-0.5">
            {(['big', 'small'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => setEnding(choice)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  ending === choice
                    ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                &ldquo;...too {choice}&rdquo;
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Query -> Key Spotlight Beam Stage */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#070B14]/90 p-3">
        <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] text-slate-400">
          <span>
            {mode === 'sandbox'
              ? 'Click any token to aim the Query flashlight'
              : 'Live Query-Key Alignment Beams'}
          </span>
          <span className="text-cyan-300">Softmax ∑ α = 100%</span>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none">
          <defs>
            <linearGradient id="beamCyan" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#00F0FF" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>

          {/* Glowing beams from active Query (top) to every Key (bottom) */}
          {tokens.map((_, kIdx) => {
            const w = weights[kIdx];
            if (w < 0.015) return null;
            const qx = tokenX(activeQuery);
            const kx = tokenX(kIdx);
            const midY = (topY + bottomY) / 2;
            const d = `M ${qx} ${topY + 14} C ${qx} ${midY}, ${kx} ${midY}, ${kx} ${bottomY - 14}`;
            return (
              <motion.path
                key={`beam-${kIdx}`}
                d={d}
                fill="none"
                stroke={kIdx === topWinnerIdx ? '#00F0FF' : '#8B5CF6'}
                initial={false}
                animate={{
                  strokeWidth: Math.max(1, w * 11),
                  strokeOpacity: Math.min(0.95, 0.12 + w * 1.4),
                }}
                transition={{ duration: 0.35 }}
                strokeLinecap="round"
              />
            );
          })}

          {/* Top Row: Query Tokens (Clickable) */}
          {tokens.map((tok, idx) => {
            const x = tokenX(idx);
            const isActive = idx === activeQuery;
            return (
              <g
                key={`q-${idx}-${tok}`}
                transform={`translate(${x}, ${topY})`}
                onClick={() => mode === 'sandbox' && setSelectedQueryIdx(idx)}
                className={mode === 'sandbox' ? 'cursor-pointer' : ''}
              >
                <rect
                  x="-24"
                  y="-13"
                  width="48"
                  height="26"
                  rx="8"
                  fill={isActive ? 'rgba(0,240,255,0.22)' : 'rgba(15,23,42,0.85)'}
                  stroke={isActive ? '#00F0FF' : 'rgba(148,163,184,0.25)'}
                  strokeWidth={isActive ? 1.8 : 1}
                />
                <text
                  textAnchor="middle"
                  y="4"
                  fontSize="10.5"
                  fontWeight={isActive ? '700' : '500'}
                  fill={isActive ? '#00F0FF' : '#CBD5E1'}
                >
                  {tok}
                </text>
              </g>
            );
          })}

          {/* Bottom Row: Key / Value Tokens + live spotlight percentage */}
          {tokens.map((tok, idx) => {
            const x = tokenX(idx);
            const w = weights[idx];
            const pct = Math.round(w * 100);
            const bright = w > 0.16;
            return (
              <g key={`k-${idx}-${tok}`} transform={`translate(${x}, ${bottomY})`}>
                <rect
                  x="-24"
                  y="-13"
                  width="48"
                  height="26"
                  rx="8"
                  fill={bright ? 'rgba(16,185,129,0.24)' : 'rgba(15,23,42,0.75)'}
                  stroke={bright ? '#10B981' : 'rgba(148,163,184,0.2)'}
                  strokeWidth={bright ? 1.6 : 1}
                />
                <text
                  textAnchor="middle"
                  y="4"
                  fontSize="10.5"
                  fontWeight={bright ? '700' : '500'}
                  fill={bright ? '#6EE7B7' : '#94A3B8'}
                >
                  {tok}
                </text>
                <text
                  textAnchor="middle"
                  y="26"
                  fontSize="9.5"
                  fontWeight="600"
                  fill={bright ? '#00F0FF' : '#64748B'}
                >
                  {pct}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact Attention Weight Matrix + Temperature Slider */}
      <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-400">
            <span>Attention Weight Matrix (Key Concepts)</span>
            <span className="text-violet-300">Rows = Queries • Cols = Keys</span>
          </div>
          <div className="grid grid-cols-6 gap-1 text-center text-[10.5px]">
            <div />
            {focusTokens.map((idx) => (
              <div key={`ch-${idx}`} className="truncate font-semibold text-slate-400">
                {tokens[idx]}
              </div>
            ))}
            {focusTokens.map((qIdx, r) => (
              <div key={`row-${qIdx}`} className="contents">
                <button
                  type="button"
                  onClick={() => mode === 'sandbox' && setSelectedQueryIdx(qIdx)}
                  className={`truncate rounded px-1 py-1 text-right font-semibold transition ${
                    activeQuery === qIdx ? 'text-cyan-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tokens[qIdx]}
                </button>
                {matrixRows[r].map((val, c) => (
                  <div
                    key={`${r}-${c}`}
                    className="rounded py-1 font-mono text-[10px] font-semibold transition-colors"
                    style={{
                      backgroundColor: `rgba(0, 240, 255, ${Math.min(0.85, 0.06 + val * 1.15)})`,
                      color: val > 0.32 ? '#0B0F19' : '#CBD5E1',
                    }}
                  >
                    {Math.round(val * 100)}%
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {mode === 'sandbox' ? (
          <div className="flex flex-col justify-center space-y-2 rounded-xl border border-slate-800/80 bg-slate-900/50 p-4">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-300">
                Spotlight Temperature (<span className="text-cyan-300">τ</span>)
              </span>
              <span className="font-mono text-cyan-300">{temperature.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2.2}
              step={0.05}
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="studio-slider w-full"
              aria-label="Softmax Temperature"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>0.25 (Laser Focus)</span>
              <span>2.20 (Soft Floodlight)</span>
            </div>
            <p className="pt-1 text-xs leading-relaxed text-slate-400">
              Lower temperature forces Softmax to lock almost 100% onto one winning Key; higher temperature blends context broadly.
            </p>
          </div>
        ) : (
          <div className="flex flex-col justify-center rounded-xl border border-slate-800/80 bg-slate-900/50 p-4 text-xs leading-relaxed text-slate-300">
            <p className="font-semibold text-cyan-300">Geometric Takeaway</p>
            <p className="mt-1 text-slate-400">
              Every token dynamically computes dot-product alignment with every other token in parallel—turning raw word embeddings into context-rich representations.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
