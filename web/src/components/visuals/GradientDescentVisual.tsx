import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, RotateCcw, StepForward } from 'lucide-react';
import { MathFormula } from '../ui/MathFormula';

interface GradientDescentVisualProps {
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
}

// Asymmetric foggy valley loss landscape with gentle secondary ripple & clear global basin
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
const PAD_TOP = 28;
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
}: GradientDescentVisualProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [theta, setTheta] = useState<number>(-2.45);
  const [lr, setLr] = useState<number>(0.34);
  const [trail, setTrail] = useState<number[]>([-2.45]);
  const [autoRolling, setAutoRolling] = useState<boolean>(false);
  const [dragging, setDragging] = useState<boolean>(false);

  // Sync choreography smoothly during narration mode
  const narrationTheta = useMemo(() => {
    if (mode !== 'narration') return theta;
    if (visualPhase === 0) return -2.45 + Math.sin(currentTime * 0.7) * 0.12;
    if (visualPhase === 1) return -2.2;
    if (visualPhase === 2) return -1.85;
    // Phase 3: smoothly glide downhill into the global basin (-0.61)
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
      const sx = toSvgX(x);
      const sy = toSvgY(lossFn(x));
      pts.push(`${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const areaPath = useMemo(() => {
    return `${curvePath} L${toSvgX(MAX_X).toFixed(1)},${VIEW_H - PAD_BOTTOM} L${toSvgX(MIN_X).toFixed(1)},${VIEW_H - PAD_BOTTOM} Z`;
  }, [curvePath]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || mode !== 'sandbox' || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = VIEW_W / rect.width;
    const nextTheta = fromSvgX((e.clientX - rect.left) * scaleX);
    setAutoRolling(false);
    setTheta(nextTheta);
    setTrail([nextTheta]);
  };

  // Tangent line & downhill step arrow geometry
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
      ? { label: 'Settled at Minimum', color: '#10B981' }
      : lr > 0.88
        ? { label: 'Overshooting Canyon Walls!', color: '#F59E0B' }
        : lr < 0.12
          ? { label: 'Slow Crawl (Tiny η)', color: '#8B5CF6' }
          : { label: 'Smooth Downhill Glide', color: '#00F0FF' };

  return (
    <div className="flex flex-col gap-4">
      {/* Top telemetry bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium"
            style={{
              borderColor: `${regime.color}55`,
              backgroundColor: `${regime.color}18`,
              color: regime.color,
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: regime.color, boxShadow: `0 0 8px ${regime.color}` }}
            />
            {regime.label}
          </span>
          <span className="rounded-full border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-slate-300">
            Position <strong className="text-cyan-300">θ = {activeTheta.toFixed(2)}</strong>
          </span>
          <span className="rounded-full border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-slate-300">
            Loss <strong className="text-violet-300">{activeLoss.toFixed(2)}</strong>
          </span>
          <span className="rounded-full border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 text-slate-300">
            Slope <strong className="text-amber-300">∇L = {activeGrad.toFixed(2)}</strong>
          </span>
        </div>

        <div className="rounded-lg border border-slate-700/50 bg-slate-950/70 px-2.5 py-1">
          <MathFormula
            latex={`\\Delta\\theta = -(${lr.toFixed(2)})(${activeGrad.toFixed(2)}) = ${(-lr * activeGrad).toFixed(2)}`}
            className="text-xs"
          />
        </div>
      </div>

      {/* Interactive SVG Loss Valley Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-[#070B14]/90">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className={`h-auto w-full select-none ${mode === 'sandbox' ? 'cursor-grab active:cursor-grabbing' : ''}`}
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
          <defs>
            <linearGradient id="valleyStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="50%" stopColor="#00F0FF" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
            <linearGradient id="valleyFill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.22" />
              <stop offset="70%" stopColor="#8B5CF6" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="fogGlow" cx="50%" cy="65%" r="55%">
              <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
            </radialGradient>
            <filter id="neonGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle misty glow */}
          <rect x="0" y="0" width={VIEW_W} height={VIEW_H} fill="url(#fogGlow)" />

          {/* Coordinate gridlines */}
          {[-2, -1, 0, 1, 2].map((gx) => (
            <line
              key={gx}
              x1={toSvgX(gx)}
              y1={PAD_TOP}
              x2={toSvgX(gx)}
              y2={VIEW_H - PAD_BOTTOM}
              stroke="rgba(148,163,184,0.1)"
              strokeDasharray="3 5"
            />
          ))}
          <line
            x1={PAD_X}
            y1={VIEW_H - PAD_BOTTOM}
            x2={VIEW_W - PAD_X}
            y2={VIEW_H - PAD_BOTTOM}
            stroke="rgba(148,163,184,0.22)"
          />

          {/* Valley shaded area & curve */}
          <path d={areaPath} fill="url(#valleyFill)" />
          <path
            d={curvePath}
            fill="none"
            stroke="url(#valleyStroke)"
            strokeWidth="3.5"
            strokeLinecap="round"
            filter="url(#neonGlow)"
          />

          {/* Global minimum beacon */}
          <g transform={`translate(${toSvgX(-0.61)}, ${toSvgY(lossFn(-0.61))})`}>
            <circle r="13" fill="rgba(16,185,129,0.14)" />
            <circle r="4.5" fill="#10B981" />
            <text
              y="22"
              textAnchor="middle"
              fill="#34D399"
              fontSize="10.5"
              fontWeight="600"
            >
              Valley Floor (θ*)
            </text>
          </g>

          {/* Historical trail breadcrumbs in sandbox mode */}
          {mode === 'sandbox' &&
            trail.map((tx, idx) => {
              const alpha = 0.16 + (idx / Math.max(1, trail.length)) * 0.55;
              const prevTx = idx > 0 ? trail[idx - 1] : null;
              return (
                <g key={`${idx}-${tx.toFixed(3)}`}>
                  {prevTx !== null && (
                    <line
                      x1={toSvgX(prevTx)}
                      y1={toSvgY(lossFn(prevTx))}
                      x2={toSvgX(tx)}
                      y2={toSvgY(lossFn(tx))}
                      stroke="#F59E0B"
                      strokeOpacity={alpha * 0.7}
                      strokeWidth="1.8"
                      strokeDasharray="4 3"
                    />
                  )}
                  <circle
                    cx={toSvgX(tx)}
                    cy={toSvgY(lossFn(tx))}
                    r={idx === trail.length - 1 ? 0 : 3.5}
                    fill="#F59E0B"
                    fillOpacity={alpha}
                  />
                </g>
              );
            })}

          {/* Local tangent slope line */}
          {(mode === 'sandbox' || visualPhase >= 2) && (
            <line
              x1={tanX1}
              y1={tanY1}
              x2={tanX2}
              y2={tanY2}
              stroke="#F59E0B"
              strokeWidth="2.2"
              strokeDasharray="5 4"
              opacity="0.88"
            />
          )}

          {/* Next predicted downhill leap preview */}
          {(mode === 'sandbox' || visualPhase >= 2) && Math.abs(activeGrad) > 0.08 && (
            <g>
              <line
                x1={marbleX}
                y1={marbleY}
                x2={nextX}
                y2={nextY}
                stroke="#00F0FF"
                strokeWidth="2.4"
                strokeOpacity="0.8"
                strokeDasharray="6 4"
              />
              <circle
                cx={nextX}
                cy={nextY}
                r="5"
                fill="none"
                stroke="#00F0FF"
                strokeWidth="2"
                strokeOpacity="0.85"
              />
            </g>
          )}

          {/* Glowing Gradient Descent Marble */}
          <motion.g
            animate={{ x: marbleX, y: marbleY }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <circle r="18" fill="rgba(0,240,255,0.18)" />
            <circle
              r="9.5"
              fill="#00F0FF"
              stroke="#0B0F19"
              strokeWidth="2.5"
              filter="url(#neonGlow)"
            />
          </motion.g>

          {/* Axis Labels */}
          <text
            x={VIEW_W / 2}
            y={VIEW_H - 10}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="11"
            fontWeight="500"
          >
            Parameter Space (θ) {mode === 'sandbox' ? '— Drag marble anywhere along the curve' : ''}
          </text>
          <text
            x={16}
            y={VIEW_H / 2}
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="11"
            fontWeight="500"
            transform={`rotate(-90 16 ${VIEW_H / 2})`}
          >
            Error Altitude L(θ)
          </text>
        </svg>
      </div>

      {/* Interactive Parameter Controls */}
      {mode === 'sandbox' && (
        <div className="grid gap-3 rounded-xl border border-slate-800/80 bg-slate-900/50 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-slate-300">
                Learning Rate (Step Size <span className="text-cyan-300">η</span>)
              </span>
              <span className="font-mono text-cyan-300">{lr.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1.15}
              step={0.01}
              value={lr}
              onChange={(e) => setLr(parseFloat(e.target.value))}
              className="studio-slider w-full"
              aria-label="Learning Rate"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>0.05 (Cautious crawl)</span>
              <span>0.35 (Sweet spot)</span>
              <span>1.15 (Overshoot!)</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAutoRolling(false);
                stepOnce();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <StepForward className="h-3.5 w-3.5" />
              1 Step
            </button>
            <button
              type="button"
              onClick={() => setAutoRolling((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-violet-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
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
