import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { CompanionMood } from '../../lib/companionStore';

interface AttentionMechanismVisualProps {
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
  breakItNonce?: number;
  onReaction?: (mood: CompanionMood, message?: string) => void;
}

const BASE_TOKENS = ['The', 'trophy', 'did', 'not', 'fit', 'in', 'the', 'suitcase', 'because', 'it', 'was', 'too'];

function rawAttentionScores(
  queryIdx: number,
  ending: 'big' | 'small',
  tokenCount: number,
): number[] {
  const scores = Array<number>(tokenCount).fill(0.15);
  scores[queryIdx] = 0.75;

  const lastIdx = tokenCount - 1;
  if (queryIdx === 9) {
    scores[1] = ending === 'big' ? 3.25 : 0.75;
    scores[7] = ending === 'small' ? 3.25 : 0.85;
    scores[lastIdx] = 1.95;
    scores[4] = 1.1;
  } else if (queryIdx === lastIdx) {
    scores[9] = 2.6;
    scores[1] = ending === 'big' ? 2.4 : 0.6;
    scores[7] = ending === 'small' ? 2.4 : 0.6;
  } else if (queryIdx === 4) {
    scores[1] = 2.4;
    scores[7] = 2.3;
    scores[3] = 1.6;
  } else if (queryIdx === 1) {
    scores[4] = 1.9;
    scores[9] = ending === 'big' ? 2.6 : 0.8;
    scores[lastIdx] = ending === 'big' ? 2.1 : 0.5;
  } else if (queryIdx === 7) {
    scores[4] = 1.85;
    scores[9] = ending === 'small' ? 2.6 : 0.8;
    scores[lastIdx] = ending === 'small' ? 2.1 : 0.5;
  } else {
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

export function AttentionMechanismVisual({
  mode,
  visualPhase,
  breakItNonce = 0,
  onReaction,
}: AttentionMechanismVisualProps) {
  const [selectedQueryIdx, setSelectedQueryIdx] = useState<number>(9);
  const [ending, setEnding] = useState<'big' | 'small'>('big');
  const [temperature, setTemperature] = useState<number>(0.75);

  useEffect(() => {
    if (breakItNonce === 0 || mode !== 'sandbox') return;
    setTemperature(0.18);
    setSelectedQueryIdx(9);
    onReaction?.('diverging', 'Temperature snapped to 0.18 — spotlight locked almost 100% onto one word and blinded context!');
  }, [breakItNonce, mode, onReaction]);

  const activeQuery = mode === 'narration' ? (visualPhase === 1 ? 4 : 9) : selectedQueryIdx;
  const activeEnding = mode === 'narration' ? 'big' : ending;
  const activeTemp = mode === 'narration' ? (visualPhase <= 2 ? 1.15 : 0.65) : temperature;

  const tokens = useMemo(() => [...BASE_TOKENS, activeEnding], [activeEnding]);

  const weights = useMemo(() => {
    const raw = rawAttentionScores(activeQuery, activeEnding, tokens.length);
    return softmaxWithTemp(raw, activeTemp);
  }, [activeQuery, activeEnding, tokens.length, activeTemp]);

  const focusTokens = [1, 4, 7, 9, 12];
  const matrixRows = useMemo(
    () =>
      focusTokens.map((qIdx) => {
        const w = softmaxWithTemp(rawAttentionScores(qIdx, activeEnding, tokens.length), activeTemp);
        return focusTokens.map((kIdx) => w[kIdx]);
      }),
    [activeEnding, activeTemp, tokens.length],
  );

  const W = 680;
  const H = 188;
  const tokenX = (idx: number) => 34 + (idx / (tokens.length - 1)) * (W - 68);
  const topY = 44;
  const bottomY = 148;
  const topWinnerIdx = weights.indexOf(Math.max(...weights));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-full border px-2.5 py-1 font-medium"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--surface-elevated)',
              color: 'var(--fg)',
            }}
          >
            Query: &ldquo;{tokens[activeQuery]}&rdquo;
          </span>
          <span
            className="rounded-full border px-2.5 py-1 font-medium"
            style={{
              borderColor: 'var(--accent-blue)',
              backgroundColor: 'var(--accent-blue-soft)',
              color: 'var(--accent-blue)',
            }}
          >
            Top Match: <strong>&ldquo;{tokens[topWinnerIdx]}&rdquo;</strong> ({Math.round(weights[topWinnerIdx] * 100)}%)
          </span>
        </div>

        {mode === 'sandbox' && (
          <div
            className="inline-flex rounded-lg border p-0.5"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
          >
            {(['big', 'small'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => setEnding(choice)}
                className="rounded-md px-3 py-1 text-xs font-semibold transition"
                style={{
                  backgroundColor: ending === choice ? 'var(--accent)' : 'transparent',
                  color: ending === choice ? 'var(--accent-fg)' : 'var(--fg-muted)',
                }}
              >
                &ldquo;...too {choice}&rdquo;
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Query -> Key Spotlight Beam Canvas */}
      <div
        className="overflow-hidden rounded-xl border p-3"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
      >
        <div
          className="mb-1.5 flex items-center justify-between px-1 text-[11px]"
          style={{ color: 'var(--fg-muted)' }}
        >
          <span>
            {mode === 'sandbox'
              ? 'Tap any word in the top row to aim the Query spotlight'
              : 'Live Query-Key Alignment Beams'}
          </span>
          <span className="font-mono">∑ α = 100%</span>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none">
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
                stroke={kIdx === topWinnerIdx ? 'var(--accent-blue)' : 'var(--series-secondary)'}
                initial={false}
                animate={{
                  strokeWidth: Math.max(1, w * 10),
                  strokeOpacity: Math.min(0.95, 0.14 + w * 1.3),
                }}
                transition={{ duration: 0.3 }}
                strokeLinecap="round"
              />
            );
          })}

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
                  rx="7"
                  fill={isActive ? 'var(--accent)' : 'var(--surface)'}
                  stroke={isActive ? 'var(--accent)' : 'var(--border-strong)'}
                  strokeWidth={isActive ? 1.6 : 1}
                />
                <text
                  textAnchor="middle"
                  y="4"
                  fontSize="10.5"
                  fontWeight={isActive ? '700' : '500'}
                  fill={isActive ? 'var(--accent-fg)' : 'var(--fg)'}
                >
                  {tok}
                </text>
              </g>
            );
          })}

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
                  rx="7"
                  fill={bright ? 'var(--accent-blue-soft)' : 'var(--surface)'}
                  stroke={bright ? 'var(--accent-blue)' : 'var(--border)'}
                  strokeWidth={bright ? 1.6 : 1}
                />
                <text
                  textAnchor="middle"
                  y="4"
                  fontSize="10.5"
                  fontWeight={bright ? '700' : '500'}
                  fill={bright ? 'var(--accent-blue)' : 'var(--fg-muted)'}
                >
                  {tok}
                </text>
                <text
                  textAnchor="middle"
                  y="26"
                  fontSize="9.5"
                  fontWeight="600"
                  fill={bright ? 'var(--fg)' : 'var(--fg-faint)'}
                >
                  {pct}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Attention Weight Matrix + Temperature Control */}
      <div className="grid gap-3 md:grid-cols-[1.25fr_1fr]">
        <div
          className="rounded-xl border p-3.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
        >
          <div
            className="mb-2 flex items-center justify-between text-[11px] font-medium"
            style={{ color: 'var(--fg-muted)' }}
          >
            <span>Attention Weight Matrix</span>
            <span>Rows = Query · Cols = Key</span>
          </div>
          <div className="grid grid-cols-6 gap-1 text-center text-[10.5px]">
            <div />
            {focusTokens.map((idx) => (
              <div key={`ch-${idx}`} className="truncate font-semibold" style={{ color: 'var(--fg-muted)' }}>
                {tokens[idx]}
              </div>
            ))}
            {focusTokens.map((qIdx, r) => (
              <div key={`row-${qIdx}`} className="contents">
                <button
                  type="button"
                  onClick={() => mode === 'sandbox' && setSelectedQueryIdx(qIdx)}
                  className="truncate rounded px-1 py-1 text-right font-semibold transition"
                  style={{
                    color: activeQuery === qIdx ? 'var(--accent-blue)' : 'var(--fg-muted)',
                  }}
                >
                  {tokens[qIdx]}
                </button>
                {matrixRows[r].map((val, c) => {
                  const high = val > 0.32;
                  return (
                    <div
                      key={`${r}-${c}`}
                      className="rounded border py-1 font-mono text-[10px] font-semibold"
                      style={{
                        borderColor: high ? 'var(--accent-blue)' : 'var(--border)',
                        backgroundColor: high
                          ? 'var(--accent-blue)'
                          : val > 0.14
                            ? 'var(--accent-blue-soft)'
                            : 'var(--surface)',
                        color: high ? '#FFFFFF' : 'var(--fg)',
                      }}
                    >
                      {Math.round(val * 100)}%
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {mode === 'sandbox' ? (
          <div
            className="flex flex-col justify-center space-y-2 rounded-xl border p-4"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
          >
            <div className="flex items-center justify-between text-xs font-medium">
              <span style={{ color: 'var(--fg-muted)' }}>
                Softmax Temperature (<strong style={{ color: 'var(--fg)' }}>τ</strong>)
              </span>
              <span className="font-mono font-semibold" style={{ color: 'var(--fg)' }}>
                {temperature.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2.2}
              step={0.05}
              value={temperature}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setTemperature(v);
                onReaction?.(v < 0.32 ? 'diverging' : 'exploring');
              }}
              className="studio-slider w-full"
              aria-label="Softmax Temperature"
            />
            <div className="flex justify-between text-[11px]" style={{ color: 'var(--fg-faint)' }}>
              <span>0.25 (Sharp Focus)</span>
              <span>2.20 (Even Blend)</span>
            </div>
            <p className="pt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
              Lower temperature concentrates weight onto one matching Key; higher temperature distributes context evenly.
            </p>
          </div>
        ) : (
          <div
            className="flex flex-col justify-center rounded-xl border p-4 text-xs leading-relaxed"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
          >
            <p className="font-semibold" style={{ color: 'var(--fg)' }}>
              Geometric Takeaway
            </p>
            <p className="mt-1" style={{ color: 'var(--fg-muted)' }}>
              Every token compares its Query vector directly against all Keys in parallel—blending Values proportionally to alignment.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
