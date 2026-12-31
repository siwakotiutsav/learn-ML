import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import type { CompanionMood } from '../../lib/companionStore';
import { MathFormula } from '../ui/MathFormula';

interface GradientDescentVisualProps {
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
  breakItNonce?: number;
  onReaction?: (mood: CompanionMood, message?: string) => void;
}

function lossFn(x: number): number {
  return 0.42 * x * x + 0.45 * Math.sin(1.4 * x) + 0.03 * x * x * x * x + 1.05;
}

function gradFn(x: number): number {
  return 0.84 * x + 0.63 * Math.cos(1.4 * x) + 0.12 * x * x * x;
}

const MIN_X = -3.2;
const MAX_X = 3.2;
const VIEW_W = 680;
const VIEW_H = 290;
const PAD_X = 44;
const PAD_TOP = 26;
const PAD_BOTTOM = 38;

function toSvgX(x: number): number {
  return PAD_X + ((x - MIN_X) / (MAX_X - MIN_X)) * (VIEW_W - PAD_X * 2);
}

function fromSvgX(svgX: number): number {
  const t = (svgX - PAD_X) / (VIEW_W - PAD_X * 2);
  return Math.max(MIN_X + 0.15, Math.min(MAX_X - 0.15, MIN_X + t * (MAX_X - MIN_X)));
}

function toSvgY(y: number): number {
  const minY = 0.4;
  const maxY = 8.4;
  const clamped = Math.max(minY, Math.min(maxY, y));
  return VIEW_H - PAD_BOTTOM - ((clamped - minY) / (maxY - minY)) * (VIEW_H - PAD_TOP - PAD_BOTTOM);
}

export function GradientDescentVisual({
  mode,
  visualPhase,
  currentTime = 0,
  breakItNonce = 0,
  onReaction,
}: GradientDescentVisualProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [theta, setTheta] = useState<number>(-2.45);
  const [lr, setLr] = useState<number>(0.34);
  const [trail, setTrail] = useState<number[]>([-2.45]);
  const [autoRolling, setAutoRolling] = useState<boolean>(false);
  const [dragging, setDragging] = useState<boolean>(false);

  // Scout "Break It" extreme edge case: oversized learning rate causes wild overshoot!
  useEffect(() => {
    if (breakItNonce === 0 || mode !== 'sandbox') return;
    setLr(1.15);
    setTheta(-2.4);
    setTrail([-2.4, 2.1, -2.55]);
    setAutoRolling(true);
    onReaction?.('diverging', 'Whoa! Learning rate η = 1.15 is way too large — watch the marble ricochet out of the valley!');
  }, [breakItNonce, mode, onReaction]);

  const narrationTheta = useMemo(() => {
    if (mode !== 'narration') return theta;
    if (visualPhase === 0) return -2.45 + Math.sin(currentTime * 0.7) * 0.12;
    if (visualPhase === 1) return -2.2;
    if (visualPhase === 2) return -1.85;
    const p = Math.min(1, Math.max(0, (currentTime - 44) / 24));
    const damped = -2.35 * Math.exp(-3.1 * p) * Math.cos(3.8 * p) - 0.61 * (1 - Math.exp(-3.1 * p));
    return Math.max(-2.7, Math.min(2.7, damped));
  }, [mode, theta, visualPhase, currentTime]);

  const activeTheta = mode === 'narration' ? narrationTheta : theta;
  const activeLoss = lossFn(activeTheta);
  const activeGrad = gradFn(activeTheta);

  const stepOnce = useCallback(() => {
    setTheta((prev) => {
      const g = gradFn(prev);
      const rawNext = prev - lr * g;
      const bounded = Math.max(MIN_X + 0.12, Math.min(MAX_X - 0.12, rawNext));
      setTrail((t) => [...t.slice(-14), bounded]);
      return bounded;
    });
  }, [lr]);

  useEffect(() => {
    if (!autoRolling || mode !== 'sandbox') return;
    const id = window.setInterval(() => {
      stepOnce();
    }, 420);
    return () => window.clearInterval(id);
  }, [autoRolling, mode, stepOnce]);

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const x = MIN_X + (i / steps) * (MAX_X - MIN_X);
      pts.push(`${i === 0 ? 'M' : 'L'}${toSvgX(x).toFixed(1)},${toSvgY(lossFn(x)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || mode !== 'sandbox' || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nextTheta = fromSvgX((e.clientX - rect.left) * (VIEW_W / rect.width));
    setAutoRolling(false);
    setTheta(nextTheta);
    setTrail([nextTheta]);
  };

  const marbleX = toSvgX(activeTheta);
  const marbleY = toSvgY(activeLoss);
  const tangentSpan = 0.48;
  const tanX1 = toSvgX(activeTheta - tangentSpan);
  const tanY1 = toSvgY(activeLoss - activeGrad * tangentSpan);
  const tanX2 = toSvgX(activeTheta + tangentSpan);
  const tanY2 = toSvgY(activeLoss + activeGrad * tangentSpan);

  const predictedNext = Math.max(
    MIN_X + 0.12,
    Math.min(MAX_X - 0.12, activeTheta - lr * activeGrad),
  );
  const nextX = toSvgX(predictedNext);
  const nextY = toSvgY(lossFn(predictedNext));

  const regime =
    Math.abs(activeGrad) < 0.12
      ? { label: 'Settled at Minimum', tone: 'var(--ok)', bg: 'var(--ok-soft)' }
      : lr > 0.88
        ? { label: 'Overshooting Slope', tone: 'var(--warn)', bg: 'var(--warn-soft)' }
        : lr < 0.12
          ? { label: 'Slow Crawl (Tiny η)', tone: 'var(--fg-muted)', bg: 'var(--surface-subtle)' }
          : { label: 'Smooth Descent', tone: 'var(--accent-blue)', bg: 'var(--accent-blue-soft)' };

  return (
    <div className="flex flex-col gap-4">
      {/* Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium"
            style={{ borderColor: regime.tone, backgroundColor: regime.bg, color: regime.tone }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: regime.tone }} />
            {regime.label}
          </span>
          <span
            className="rounded-full border px-2.5 py-1 font-mono"
            style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
          >
            θ = <strong style={{ color: 'var(--fg)' }}>{activeTheta.toFixed(2)}</strong>
          </span>
          <span
            className="rounded-full border px-2.5 py-1 font-mono"
            style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
          >
            L(θ) = <strong style={{ color: 'var(--fg)' }}>{activeLoss.toFixed(2)}</strong>
          </span>
          <span
            className="rounded-full border px-2.5 py-1 font-mono"
            style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
          >
            ∇L = <strong style={{ color: 'var(--fg)' }}>{activeGrad.toFixed(2)}</strong>
          </span>
        </div>

        <div
          className="rounded-lg border px-2.5 py-1"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
        >
          <MathFormula
            latex={`\\Delta\\theta = -(${lr.toFixed(2)})(${activeGrad.toFixed(2)}) = ${(-lr * activeGrad).toFixed(2)}`}
            className="text-xs"
          />
        </div>
      </div>

      {/* Monochrome-First Loss Landscape Canvas */}
      <div
        className="relative overflow-hidden rounded-xl border"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className={`h-auto w-full select-none ${mode === 'sandbox' ? 'cursor-grab touch-none active:cursor-grabbing' : ''}`}
          onPointerDown={(e) => {
            if (mode !== 'sandbox') return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
            setAutoRolling(false);
            const rect = e.currentTarget.getBoundingClientRect();
            const nextTheta = fromSvgX((e.clientX - rect.left) * (VIEW_W / rect.width));
            setTheta(nextTheta);
            setTrail([nextTheta]);
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
        >
          {/* Minimal Gridlines */}
          {[-2, -1, 0, 1, 2].map((gx) => (
            <line
              key={gx}
              x1={toSvgX(gx)}
              y1={PAD_TOP}
              x2={toSvgX(gx)}
              y2={VIEW_H - PAD_BOTTOM}
              stroke="var(--series-grid)"
              strokeDasharray="3 5"
            />
          ))}
          <line
            x1={PAD_X}
            y1={VIEW_H - PAD_BOTTOM}
            x2={VIEW_W - PAD_X}
            y2={VIEW_H - PAD_BOTTOM}
            stroke="var(--series-axis)"
          />

          {/* Loss Landscape Curve */}
          <path
            d={curvePath}
            fill="none"
            stroke="var(--series-primary)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Global Minimum Marker */}
          <g transform={`translate(${toSvgX(-0.61)}, ${toSvgY(lossFn(-0.61))})`}>
            <circle r="10" fill="var(--ok-soft)" />
            <circle r="4" fill="var(--ok)" />
            <text
              y="22"
              textAnchor="middle"
              fill="var(--ok)"
              fontSize="10.5"
              fontWeight="600"
            >
              Minimum (θ*)
            </text>
          </g>

          {/* Descent Breadcrumb Trail */}
          {mode === 'sandbox' &&
            trail.map((tx, idx) => {
              const alpha = 0.2 + (idx / Math.max(1, trail.length)) * 0.65;
              const prevTx = idx > 0 ? trail[idx - 1] : null;
              return (
                <g key={`${idx}-${tx.toFixed(3)}`}>
                  {prevTx !== null && (
                    <line
                      x1={toSvgX(prevTx)}
                      y1={toSvgY(lossFn(prevTx))}
                      x2={toSvgX(tx)}
                      y2={toSvgY(lossFn(tx))}
                      stroke="var(--accent-blue)"
                      strokeOpacity={alpha * 0.8}
                      strokeWidth="1.6"
                      strokeDasharray="4 3"
                    />
                  )}
                  <circle
                    cx={toSvgX(tx)}
                    cy={toSvgY(lossFn(tx))}
                    r={idx === trail.length - 1 ? 0 : 3.2}
                    fill="var(--accent-blue)"
                    fillOpacity={alpha}
                  />
                </g>
              );
            })}

          {/* Local Tangent Slope Line */}
          {(mode === 'sandbox' || visualPhase >= 2) && (
            <line
              x1={tanX1}
              y1={tanY1}
              x2={tanX2}
              y2={tanY2}
              stroke="var(--warn)"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          )}

          {/* Predicted Downhill Step Preview */}
          {(mode === 'sandbox' || visualPhase >= 2) && Math.abs(activeGrad) > 0.08 && (
            <g>
              <line
                x1={marbleX}
                y1={marbleY}
                x2={nextX}
                y2={nextY}
                stroke="var(--accent-blue)"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
              <circle
                cx={nextX}
                cy={nextY}
                r="4.5"
                fill="none"
                stroke="var(--accent-blue)"
                strokeWidth="2"
              />
            </g>
          )}

          {/* Marble */}
          <motion.g
            initial={false}
            animate={{ x: marbleX, y: marbleY }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <circle r="15" fill="var(--accent-blue-soft)" />
            <circle
              r="8.5"
              fill="var(--accent)"
              stroke="var(--bg)"
              strokeWidth="2.5"
            />
          </motion.g>

          <text
            x={VIEW_W / 2}
            y={VIEW_H - 10}
            textAnchor="middle"
            fill="var(--fg-muted)"
            fontSize="11"
            fontWeight="500"
          >
            Parameter Space (θ){mode === 'sandbox' ? ' — Drag marble horizontally' : ''}
          </text>
          <text
            x={16}
            y={VIEW_H / 2}
            textAnchor="middle"
            fill="var(--fg-muted)"
            fontSize="11"
            fontWeight="500"
            transform={`rotate(-90 16 ${VIEW_H / 2})`}
          >
            Loss L(θ)
          </text>
        </svg>
      </div>

      {/* Parameter Controls */}
      {mode === 'sandbox' && (
        <div
          className="grid gap-4 rounded-xl border p-4 sm:grid-cols-[1fr_auto] sm:items-center"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <span style={{ color: 'var(--fg-muted)' }}>
                Learning Rate (Step Size <strong style={{ color: 'var(--fg)' }}>η</strong>)
              </span>
              <span className="font-mono font-semibold" style={{ color: 'var(--fg)' }}>
                {lr.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1.15}
              step={0.01}
              value={lr}
              onChange={(e) => {
                const nextLr = parseFloat(e.target.value);
                setLr(nextLr);
                onReaction?.(
                  nextLr > 0.88
                    ? 'diverging'
                    : nextLr < 0.12
                      ? 'empathetic'
                      : 'exploring',
                  nextLr > 0.88
                    ? 'Careful! That step size overshoots the canyon walls.'
                    : undefined,
                );
              }}
              className="studio-slider w-full"
              aria-label="Learning Rate"
            />
            <div className="flex justify-between text-[11px]" style={{ color: 'var(--fg-faint)' }}>
              <span>0.05 (Slow)</span>
              <span>0.35 (Balanced)</span>
              <span>1.15 (Overshoot)</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAutoRolling(false);
                stepOnce();
              }}
              className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              <StepForward className="h-3.5 w-3.5" />
              1 Step
            </button>
            <button
              type="button"
              onClick={() => setAutoRolling((v) => !v)}
              className="studio-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
            >
              {autoRolling ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {autoRolling ? 'Pause' : 'Roll'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoRolling(false);
                setTheta(-2.45);
                setTrail([-2.45]);
              }}
              className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
