import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { CompanionMood } from '../../lib/companionStore';

interface BiasVarianceVisualProps {
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
  breakItNonce?: number;
  onReaction?: (mood: CompanionMood, message?: string) => void;
}

const SAMPLE_X = [-1.0, -0.82, -0.62, -0.42, -0.22, -0.02, 0.18, 0.38, 0.58, 0.78, 0.98];
const NOISE_OFFSETS = [0.24, -0.32, 0.18, -0.26, 0.34, -0.15, 0.29, -0.36, 0.21, -0.24, 0.31];

function trueSignal(x: number): number {
  return Math.sin(x * Math.PI * 0.92) * 0.85;
}

function fitPolynomial(xs: number[], ys: number[], deg: number): number[] {
  const m = deg + 1;
  const A: number[][] = Array.from({ length: m }, () => Array<number>(m).fill(0));
  const b: number[] = Array<number>(m).fill(0);

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    const powers: number[] = [1];
    for (let p = 1; p < m; p++) powers.push(powers[p - 1] * x);
    for (let r = 0; r < m; r++) {
      b[r] += powers[r] * y;
      for (let c = 0; c < m; c++) {
        A[r][c] += powers[r] * powers[c];
      }
    }
  }
  for (let r = 0; r < m; r++) A[r][r] += 1e-6;

  for (let col = 0; col < m; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < m; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivotRow][col])) pivotRow = r;
    }
    [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
    [b[col], b[pivotRow]] = [b[pivotRow], b[col]];

    const pivot = A[col][col] || 1e-9;
    for (let r = col + 1; r < m; r++) {
      const factor = A[r][col] / pivot;
      b[r] -= factor * b[col];
      for (let c = col; c < m; c++) A[r][c] -= factor * A[col][c];
    }
  }

  const coeffs = Array<number>(m).fill(0);
  for (let r = m - 1; r >= 0; r--) {
    let sum = b[r];
    for (let c = r + 1; c < m; c++) sum -= A[r][c] * coeffs[c];
    coeffs[r] = sum / (A[r][r] || 1e-9);
  }
  return coeffs;
}

function evalPoly(coeffs: number[], x: number): number {
  let acc = 0;
  let xp = 1;
  for (let i = 0; i < coeffs.length; i++) {
    acc += coeffs[i] * xp;
    xp *= x;
  }
  return acc;
}

const ARCHER_ANGLES = [0.4, 1.1, 1.9, 2.6, 3.3, 4.1, 4.8, 5.5, 0.8, 3.8];
const ARCHER_RADII = [0.62, 0.94, 0.45, 0.85, 0.72, 1.0, 0.52, 0.88, 0.36, 0.78];

export function BiasVarianceVisual({
  mode,
  visualPhase,
  breakItNonce = 0,
  onReaction,
}: BiasVarianceVisualProps) {
  const [degree, setDegree] = useState<number>(3);
  const [noiseScale, setNoiseScale] = useState<number>(0.75);

  useEffect(() => {
    if (breakItNonce === 0 || mode !== 'sandbox') return;
    setDegree(9);
    setNoiseScale(1.35);
    onReaction?.('diverging', 'Degree 9 + heavy noise! The model memorized every wiggle — textbook overfitting.');
  }, [breakItNonce, mode, onReaction]);

  const activeDegree =
    mode === 'narration'
      ? visualPhase <= 1
        ? 1
        : visualPhase === 2
          ? 8
          : 3
      : degree;

  const activeNoise = mode === 'narration' ? 0.8 : noiseScale;

  const points = useMemo(
    () =>
      SAMPLE_X.map((x, idx) => ({
        x,
        y: trueSignal(x) + NOISE_OFFSETS[idx] * activeNoise,
      })),
    [activeNoise],
  );

  const coeffs = useMemo(
    () =>
      fitPolynomial(
        points.map((p) => p.x),
        points.map((p) => p.y),
        activeDegree,
      ),
    [points, activeDegree],
  );

  const W = 430;
  const H = 250;
  const padX = 26;
  const padY = 24;
  const mapX = (x: number) => padX + ((x + 1.1) / 2.2) * (W - padX * 2);
  const mapY = (y: number) => {
    const clamped = Math.max(-1.65, Math.min(1.65, y));
    return H - padY - ((clamped + 1.65) / 3.3) * (H - padY * 2);
  };

  const trueWavePath = useMemo(() => {
    const segs: string[] = [];
    for (let i = 0; i <= 100; i++) {
      const x = -1.06 + (i / 100) * 2.12;
      segs.push(`${i === 0 ? 'M' : 'L'}${mapX(x).toFixed(1)},${mapY(trueSignal(x)).toFixed(1)}`);
    }
    return segs.join(' ');
  }, []);

  const fitCurvePath = useMemo(() => {
    const segs: string[] = [];
    for (let i = 0; i <= 110; i++) {
      const x = -1.06 + (i / 110) * 2.12;
      segs.push(`${i === 0 ? 'M' : 'L'}${mapX(x).toFixed(1)},${mapY(evalPoly(coeffs, x)).toFixed(1)}`);
    }
    return segs.join(' ');
  }, [coeffs]);

  const biasScore = Math.round(Math.max(5, 92 * Math.exp(-0.78 * (activeDegree - 1))));
  const varianceScore = Math.round(
    Math.min(98, 8 + Math.pow(Math.max(0, activeDegree - 1.4), 1.85) * (2.6 + activeNoise * 1.4)),
  );
  const totalError = Math.min(100, Math.round(biasScore * 0.52 + varianceScore * 0.56 + activeNoise * 14));

  const biasOffsetPx = (biasScore / 100) * 44;
  const scatterRadiusPx = 6 + (varianceScore / 100) * 42;

  const regime =
    activeDegree <= 2
      ? { label: 'High Bias · Underfitting', tone: 'var(--warn)', bg: 'var(--warn-soft)' }
      : activeDegree >= 6
        ? { label: 'High Variance · Overfitting', tone: 'var(--danger)', bg: 'var(--danger-soft)' }
        : { label: 'Balanced Sweet Spot', tone: 'var(--ok)', bg: 'var(--ok-soft)' };

  const activeStroke =
    activeDegree >= 6
      ? 'var(--danger)'
      : activeDegree <= 2
        ? 'var(--warn)'
        : 'var(--accent-blue)';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium"
          style={{ borderColor: regime.tone, backgroundColor: regime.bg, color: regime.tone }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: regime.tone }} />
          {regime.label}
        </span>

        <div className="flex flex-wrap items-center gap-3 font-mono" style={{ color: 'var(--fg-muted)' }}>
          <span>
            Bias² <strong style={{ color: 'var(--fg)' }}>{biasScore}%</strong>
          </span>
          <span>
            Variance <strong style={{ color: 'var(--fg)' }}>{varianceScore}%</strong>
          </span>
          <span>
            Test Error <strong style={{ color: 'var(--fg)' }}>{totalError}%</strong>
          </span>
        </div>
      </div>

      {/* Dual Visual: Curve Fit + Archery Target */}
      <div className="grid gap-3 md:grid-cols-[1.55fr_1fr]">
        <div
          className="relative overflow-hidden rounded-xl border p-2.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
        >
          <div
            className="mb-1 flex items-center justify-between px-1.5 text-[11px]"
            style={{ color: 'var(--fg-muted)' }}
          >
            <span>Polynomial Fit (Degree {activeDegree})</span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-0.5 w-3 border-t-2 border-dashed" style={{ borderColor: 'var(--series-secondary)' }} />
                True Signal
              </span>
              <span className="inline-flex items-center gap-1" style={{ color: activeStroke }}>
                <span className="h-0.5 w-3" style={{ backgroundColor: activeStroke }} />
                Model Fit
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
            <line x1={padX} y1={mapY(0)} x2={W - padX} y2={mapY(0)} stroke="var(--series-grid)" />
            <line x1={mapX(0)} y1={padY} x2={mapX(0)} y2={H - padY} stroke="var(--series-grid)" />

            <path
              d={trueWavePath}
              fill="none"
              stroke="var(--series-secondary)"
              strokeWidth="2"
              strokeDasharray="6 5"
            />
            <path
              d={fitCurvePath}
              fill="none"
              stroke={activeStroke}
              strokeWidth="3"
              strokeLinecap="round"
            />

            {points.map((pt, i) => (
              <circle
                key={i}
                cx={mapX(pt.x)}
                cy={mapY(pt.y)}
                r="4.5"
                fill="var(--fg)"
                stroke="var(--bg)"
                strokeWidth="1.5"
              />
            ))}
          </svg>
        </div>

        {/* Archery Target Analogy */}
        <div
          className="flex flex-col items-center justify-between rounded-xl border p-3"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
        >
          <div className="w-full text-center text-[11px] font-medium" style={{ color: 'var(--fg-muted)' }}>
            Archery Target Analogy
          </div>
          <svg viewBox="0 0 180 180" className="h-44 w-44">
            <circle cx="90" cy="90" r="76" fill="none" stroke="var(--series-grid)" strokeWidth="1.2" />
            <circle cx="90" cy="90" r="54" fill="none" stroke="var(--series-axis)" strokeWidth="1.2" />
            <circle cx="90" cy="90" r="32" fill="none" stroke="var(--series-axis)" strokeWidth="1.2" />
            <circle cx="90" cy="90" r="10" fill="var(--ok-soft)" stroke="var(--ok)" strokeWidth="1.6" />

            <motion.circle
              initial={false}
              cx={90 - biasOffsetPx}
              cy={90 - biasOffsetPx * 0.45}
              animate={{ cx: 90 - biasOffsetPx, cy: 90 - biasOffsetPx * 0.45 }}
              transition={{ type: 'spring', stiffness: 180, damping: 20 }}
              r="5"
              fill="none"
              stroke="var(--warn)"
              strokeWidth="1.6"
              strokeDasharray="2 2"
            />

            {ARCHER_ANGLES.map((angle, i) => {
              const ax = 90 - biasOffsetPx + Math.cos(angle) * scatterRadiusPx * ARCHER_RADII[i];
              const ay = 90 - biasOffsetPx * 0.45 + Math.sin(angle) * scatterRadiusPx * ARCHER_RADII[i];
              const clampedX = Math.max(16, Math.min(164, ax));
              const clampedY = Math.max(16, Math.min(164, ay));
              return (
                <motion.circle
                  key={i}
                  initial={false}
                  cx={clampedX}
                  cy={clampedY}
                  animate={{ cx: clampedX, cy: clampedY }}
                  transition={{ type: 'spring', stiffness: 190, damping: 18 }}
                  r="4"
                  fill={activeStroke}
                  stroke="var(--bg)"
                  strokeWidth="1.2"
                />
              );
            })}
          </svg>
          <p className="text-center text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            {activeDegree <= 2
              ? 'Tight grouping, off-center miss'
              : activeDegree >= 6
                ? 'Centered average, wide scatter'
                : 'Tight grouping on the bullseye'}
          </p>
        </div>
      </div>

      {/* Interactive Controls */}
      {mode === 'sandbox' && (
        <div
          className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
        >
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <span style={{ color: 'var(--fg-muted)' }}>Polynomial Degree</span>
              <span className="font-mono font-semibold" style={{ color: 'var(--fg)' }}>
                Degree {degree}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={9}
              step={1}
              value={degree}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setDegree(v);
                onReaction?.(v >= 7 ? 'diverging' : v <= 2 ? 'warning' : 'celebrating');
              }}
              className="studio-slider w-full"
              aria-label="Polynomial Degree"
            />
            <div className="flex justify-between text-[11px]" style={{ color: 'var(--fg-faint)' }}>
              <span>1 (Rigid Line)</span>
              <span>3 (Sweet Spot)</span>
              <span>9 (High Variance)</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <span style={{ color: 'var(--fg-muted)' }}>Measurement Noise (σ)</span>
              <span className="font-mono font-semibold" style={{ color: 'var(--fg)' }}>
                {noiseScale.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.4}
              step={0.05}
              value={noiseScale}
              onChange={(e) => setNoiseScale(parseFloat(e.target.value))}
              className="studio-slider w-full"
              aria-label="Measurement Noise"
            />
            <div className="flex justify-between text-[11px]" style={{ color: 'var(--fg-faint)' }}>
              <span>Clean Signal</span>
              <span>High Noise</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
