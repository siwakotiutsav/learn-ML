import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';

interface DomainSandboxProps {
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
}

function gaussian(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

function makeCurvePath(
  fn: (x: number) => number,
  xMin: number,
  xMax: number,
  yMax: number,
  W = 640,
  H = 240,
): string {
  const padX = 36;
  const padY = 26;
  const pts: string[] = [];
  for (let i = 0; i <= 100; i++) {
    const x = xMin + (i / 100) * (xMax - xMin);
    const sx = padX + (i / 100) * (W - padX * 2);
    const sy = H - padY - Math.min(1, Math.max(0, fn(x) / yMax)) * (H - padY * 2);
    pts.push(`${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`);
  }
  return pts.join(' ');
}

/** 1. Probability & Bayes Posterior Updating Sandbox */
export function ProbabilityBayesVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [priorMean, setPriorMean] = useState(-1.2);
  const [evidenceWeight, setEvidenceWeight] = useState(1.2);

  const muPrior = mode === 'narration' ? -1.4 : priorMean;
  const ev = mode === 'narration' ? (visualPhase <= 1 ? 0.35 : visualPhase === 2 ? 1.1 : 2.1) : evidenceWeight;
  const muLik = 1.6;
  const sigPrior = 1.15;
  const sigLik = 1.35 / Math.sqrt(Math.max(0.25, ev));
  const precP = 1 / (sigPrior * sigPrior);
  const precL = 1 / (sigLik * sigLik);
  const sigPost = Math.sqrt(1 / (precP + precL));
  const muPost = (precP * muPrior + precL * muLik) / (precP + precL);

  const priorPath = useMemo(() => makeCurvePath((x) => gaussian(x, muPrior, sigPrior), -4, 4, 0.95), [muPrior, sigPrior]);
  const likPath = useMemo(() => makeCurvePath((x) => gaussian(x, muLik, sigLik), -4, 4, 0.95), [sigLik]);
  const postPath = useMemo(() => makeCurvePath((x) => gaussian(x, muPost, sigPost), -4, 4, 0.95), [muPost, sigPost]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-3" style={{ color: 'var(--fg-muted)' }}>
          <span>Prior μ = <strong style={{ color: 'var(--fg)' }}>{muPrior.toFixed(1)}</strong></span>
          <span>Posterior μ = <strong style={{ color: 'var(--accent-blue)' }}>{muPost.toFixed(2)}</strong></span>
          <span>Uncertainty σ = <strong style={{ color: 'var(--ok)' }}>{sigPost.toFixed(2)}</strong></span>
        </div>
        <span className="font-mono text-[11px]" style={{ color: 'var(--fg-faint)' }}>
          Posterior ∝ Prior × Likelihood
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 640 240" className="h-auto w-full">
          <line x1="36" y1="214" x2="604" y2="214" stroke="var(--series-axis)" />
          <path d={priorPath} fill="none" stroke="var(--series-secondary)" strokeWidth="2" strokeDasharray="6 4" />
          <path d={likPath} fill="none" stroke="var(--warn)" strokeWidth="2" strokeDasharray="3 3" />
          <path d={postPath} fill="none" stroke="var(--accent-blue)" strokeWidth="3.2" strokeLinecap="round" />
          <text x="52" y="28" fill="var(--series-secondary)" fontSize="11">Prior Belief</text>
          <text x="270" y="28" fill="var(--accent-blue)" fontSize="11" fontWeight="600">Updated Posterior</text>
          <text x="485" y="28" fill="var(--warn)" fontSize="11">New Evidence</text>
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Prior Center</span><span className="font-mono">{priorMean.toFixed(1)}</span></div>
            <input type="range" min={-2.5} max={0.8} step={0.1} value={priorMean} onChange={(e) => setPriorMean(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Prior Center" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Evidence Strength</span><span className="font-mono">{evidenceWeight.toFixed(1)}×</span></div>
            <input type="range" min={0.3} max={3.0} step={0.1} value={evidenceWeight} onChange={(e) => setEvidenceWeight(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Evidence Strength" />
          </div>
        </div>
      )}
    </div>
  );
}

/** 2. Linear Algebra Vectors, Dot Product & PCA Projection Sandbox */
export function LinearGeometryVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [angleDeg, setAngleDeg] = useState(35);
  const [stretch, setStretch] = useState(1.25);

  const deg = mode === 'narration' ? (visualPhase === 0 ? 75 : visualPhase === 1 ? 45 : 22) : angleDeg;
  const sc = mode === 'narration' ? 1.2 : stretch;
  const rad = (deg * Math.PI) / 180;
  const cosVal = Math.cos(rad);
  const cx = 190;
  const cy = 190;
  const len = 115 * sc;
  const vx = cx + Math.cos(rad) * len;
  const vy = cy - Math.sin(rad) * len;
  const projX = cx + Math.cos(rad) * len;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span style={{ color: 'var(--fg-muted)' }}>Angle θ = <strong style={{ color: 'var(--fg)' }}>{deg}°</strong></span>
        <span style={{ color: 'var(--fg-muted)' }}>Alignment cos(θ) = <strong style={{ color: 'var(--accent-blue)' }}>{cosVal.toFixed(2)}</strong></span>
        <span style={{ color: 'var(--fg-muted)' }}>Projection = <strong style={{ color: 'var(--ok)' }}>{(sc * cosVal).toFixed(2)}</strong></span>
      </div>

      <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 640 240" className="h-auto w-full">
          <line x1="60" y1={cy} x2="580" y2={cy} stroke="var(--series-axis)" />
          <line x1={cx} y1="22" x2={cx} y2="220" stroke="var(--series-axis)" />
          {/* Reference principal axis vector */}
          <line x1={cx} y1={cy} x2={cx + 150} y2={cy} stroke="var(--series-secondary)" strokeWidth="3" />
          {/* Projection shadow */}
          <line x1={cx} y1={cy} x2={projX} y2={cy} stroke="var(--ok)" strokeWidth="5" strokeLinecap="round" />
          <line x1={vx} y1={vy} x2={projX} y2={cy} stroke="var(--series-grid)" strokeWidth="2" strokeDasharray="4 4" />
          {/* Active vector */}
          <line x1={cx} y1={cy} x2={vx} y2={vy} stroke="var(--accent-blue)" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx={vx} cy={vy} r="6.5" fill="var(--accent)" stroke="var(--bg)" strokeWidth="2" />
          <text x="410" y="64" fill="var(--fg)" fontSize="12" fontWeight="600">Geometric Alignment</text>
          <text x="410" y="86" fill="var(--fg-muted)" fontSize="11">0° → parallel (max dot product)</text>
          <text x="410" y="106" fill="var(--fg-muted)" fontSize="11">90° → orthogonal (zero projection)</text>
          <text x="410" y="126" fill="var(--fg-muted)" fontSize="11">180° → opposite direction</text>
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Vector Angle θ</span><span className="font-mono">{angleDeg}°</span></div>
            <input type="range" min={0} max={180} step={1} value={angleDeg} onChange={(e) => setAngleDeg(parseInt(e.target.value, 10))} className="studio-slider w-full" aria-label="Vector Angle" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Magnitude Scale</span><span className="font-mono">{stretch.toFixed(2)}×</span></div>
            <input type="range" min={0.5} max={1.5} step={0.05} value={stretch} onChange={(e) => setStretch(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Magnitude Scale" />
          </div>
        </div>
      )}
    </div>
  );
}

/** 3. Data Scaling & Outlier Leverage Sandbox */
export function DataScalingVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [outlierPull, setOutlierPull] = useState(2.2);
  const [standardized, setStandardized] = useState(false);

  const pull = mode === 'narration' ? (visualPhase <= 1 ? 3.2 : 1.1) : outlierPull;
  const isStd = mode === 'narration' ? visualPhase >= 2 : standardized;

  const basePts = [-1.4, -0.9, -0.4, 0.1, 0.5, 0.9, 1.3];
  const outlierX = isStd ? Math.min(2.1, 1.5 + pull * 0.2) : 1.5 + pull;
  const allPts = [...basePts, outlierX];
  const meanX = allPts.reduce((a, b) => a + b, 0) / allPts.length;
  const medianX = 0.3;
  const mapX = (v: number) => 60 + ((v + 2.2) / 7.5) * 520;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <span style={{ color: 'var(--fg-muted)' }}>Mean = <strong style={{ color: 'var(--warn)' }}>{meanX.toFixed(2)}</strong></span>
        <span style={{ color: 'var(--fg-muted)' }}>Median = <strong style={{ color: 'var(--ok)' }}>{medianX.toFixed(2)}</strong></span>
        <span style={{ color: 'var(--fg-muted)' }}>Mode: <strong style={{ color: 'var(--fg)' }}>{isStd ? 'Scaled / Clipped' : 'Raw Unscaled'}</strong></span>
      </div>

      <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 640 190" className="h-auto w-full">
          <line x1="44" y1="115" x2="596" y2="115" stroke="var(--series-axis)" strokeWidth="2" />
          {/* Median line */}
          <line x1={mapX(medianX)} y1="45" x2={mapX(medianX)} y2="150" stroke="var(--ok)" strokeWidth="2" strokeDasharray="4 4" />
          <text x={mapX(medianX)} y="36" textAnchor="middle" fill="var(--ok)" fontSize="11" fontWeight="600">Median (Stable)</text>
          {/* Mean line */}
          <line x1={mapX(meanX)} y1="58" x2={mapX(meanX)} y2="165" stroke="var(--warn)" strokeWidth="2.4" />
          <text x={mapX(meanX)} y="178" textAnchor="middle" fill="var(--warn)" fontSize="11" fontWeight="600">Mean (Pulled)</text>
          {basePts.map((v, i) => (
            <circle key={i} cx={mapX(v)} cy="115" r="6" fill="var(--fg)" stroke="var(--bg)" strokeWidth="1.5" />
          ))}
          <motion.circle
            initial={false}
            cx={mapX(outlierX)}
            cy={115}
            animate={{ cx: mapX(outlierX) }}
            r="8.5"
            fill="var(--danger)"
            stroke="var(--bg)"
            strokeWidth="2"
          />
          <text x={mapX(outlierX)} y="95" textAnchor="middle" fill="var(--danger)" fontSize="10.5" fontWeight="600">Outlier</text>
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-[1fr_auto] sm:items-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Outlier Distance</span><span className="font-mono">+{outlierPull.toFixed(1)}σ</span></div>
            <input type="range" min={0.2} max={3.5} step={0.1} value={outlierPull} onChange={(e) => setOutlierPull(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Outlier Distance" />
          </div>
          <button
            type="button"
            onClick={() => setStandardized((s) => !s)}
            className="studio-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {standardized ? 'Show Raw Scale' : 'Apply Robust Scaling'}
          </button>
        </div>
      )}
    </div>
  );
}

/** 4. Decision Boundary & Margin Classifier Sandbox */
export function DecisionBoundaryVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [curvature, setCurvature] = useState(0.5);
  const [margin, setMargin] = useState(32);

  const curv = mode === 'narration' ? (visualPhase <= 1 ? 0.1 : visualPhase === 2 ? 0.55 : 0.9) : curvature;
  const mrg = mode === 'narration' ? 30 : margin;

  const boundaryPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = 60 + t * 520;
      const y = 128 + Math.sin(t * Math.PI * 2.2) * (curv * 46) - (t - 0.5) * 40;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [curv]);

  const upperMargin = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = 60 + t * 520;
      const y = 128 - mrg + Math.sin(t * Math.PI * 2.2) * (curv * 46) - (t - 0.5) * 40;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [curv, mrg]);

  const lowerMargin = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = 60 + t * 520;
      const y = 128 + mrg + Math.sin(t * Math.PI * 2.2) * (curv * 46) - (t - 0.5) * 40;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [curv, mrg]);

  const classA = [[110, 62], [175, 86], [240, 56], [310, 74], [405, 62], [490, 50], [540, 82]];
  const classB = [[120, 194], [190, 206], [260, 178], [345, 202], [430, 184], [505, 198], [550, 170]];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
        <span>Curvature = <strong style={{ color: 'var(--fg)' }}>{Math.round(curv * 100)}%</strong></span>
        <span>Margin Width = <strong style={{ color: 'var(--accent-blue)' }}>{mrg}px</strong></span>
      </div>

      <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 640 240" className="h-auto w-full">
          <path d={upperMargin} fill="none" stroke="var(--series-grid)" strokeWidth="1.8" strokeDasharray="5 4" />
          <path d={lowerMargin} fill="none" stroke="var(--series-grid)" strokeWidth="1.8" strokeDasharray="5 4" />
          <path d={boundaryPath} fill="none" stroke="var(--accent-blue)" strokeWidth="3" strokeLinecap="round" />
          {classA.map(([x, y], i) => (
            <circle key={`a-${i}`} cx={x} cy={y} r="6.5" fill="var(--fg)" stroke="var(--bg)" strokeWidth="1.8" />
          ))}
          {classB.map(([x, y], i) => (
            <rect key={`b-${i}`} x={x - 6} y={y - 6} width="12" height="12" rx="2.5" fill="none" stroke="var(--fg-muted)" strokeWidth="2.2" />
          ))}
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Boundary Flexibility</span><span className="font-mono">{Math.round(curvature * 100)}%</span></div>
            <input type="range" min={0} max={1} step={0.05} value={curvature} onChange={(e) => setCurvature(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Boundary Flexibility" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Safety Margin</span><span className="font-mono">{margin}px</span></div>
            <input type="range" min={12} max={52} step={2} value={margin} onChange={(e) => setMargin(parseInt(e.target.value, 10))} className="studio-slider w-full" aria-label="Safety Margin" />
          </div>
        </div>
      )}
    </div>
  );
}

/** 5. Evaluation Threshold, Precision/Recall & ROC Sandbox */
export function EvaluationRocVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [threshold, setThreshold] = useState(0.5);
  const thr = mode === 'narration' ? (visualPhase <= 1 ? 0.35 : visualPhase === 2 ? 0.65 : 0.5) : threshold;

  const tpr = Math.max(0.05, Math.min(0.99, 1 / (1 + Math.exp((thr - 0.68) * 7.5))));
  const fpr = Math.max(0.02, Math.min(0.96, 1 / (1 + Math.exp((thr - 0.32) * 7.5))));
  const precision = tpr / (tpr + fpr + 0.001);
  const f1 = (2 * precision * tpr) / (precision + tpr + 0.001);

  const negPath = useMemo(() => makeCurvePath((x) => gaussian(x, 0.32, 0.16), 0, 1, 2.7, 380, 210), []);
  const posPath = useMemo(() => makeCurvePath((x) => gaussian(x, 0.68, 0.16), 0, 1, 2.7, 380, 210), []);
  const gateX = 36 + thr * (380 - 72);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between gap-2 text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
        <span>Threshold = <strong style={{ color: 'var(--fg)' }}>{thr.toFixed(2)}</strong></span>
        <span>Precision = <strong style={{ color: 'var(--accent-blue)' }}>{Math.round(precision * 100)}%</strong></span>
        <span>Recall (TPR) = <strong style={{ color: 'var(--ok)' }}>{Math.round(tpr * 100)}%</strong></span>
        <span>F1 = <strong style={{ color: 'var(--fg)' }}>{Math.round(f1 * 100)}%</strong></span>
      </div>

      <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
        <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
          <svg viewBox="0 0 380 210" className="h-auto w-full">
            <line x1="36" y1="184" x2="344" y2="184" stroke="var(--series-axis)" />
            <path d={negPath} fill="none" stroke="var(--series-secondary)" strokeWidth="2.2" strokeDasharray="5 4" />
            <path d={posPath} fill="none" stroke="var(--ok)" strokeWidth="2.6" />
            <line x1={gateX} y1="22" x2={gateX} y2="184" stroke="var(--accent-blue)" strokeWidth="2.5" />
            <text x={gateX} y="16" textAnchor="middle" fill="var(--accent-blue)" fontSize="10.5" fontWeight="600">Gate</text>
          </svg>
        </div>

        <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
          <svg viewBox="0 0 210 210" className="mx-auto h-44 w-44">
            <rect x="26" y="20" width="160" height="160" fill="none" stroke="var(--series-axis)" />
            <line x1="26" y1="180" x2="186" y2="20" stroke="var(--series-grid)" strokeDasharray="4 4" />
            <path d="M 26 180 Q 42 40 186 20" fill="none" stroke="var(--series-primary)" strokeWidth="2.4" />
            <circle cx={26 + fpr * 160} cy={180 - tpr * 160} r="6.5" fill="var(--accent-blue)" stroke="var(--bg)" strokeWidth="2" />
            <text x="106" y="198" textAnchor="middle" fill="var(--fg-muted)" fontSize="10">False Positive Rate</text>
          </svg>
        </div>
      </div>

      {mode === 'sandbox' && (
        <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="mb-1.5 flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Decision Threshold Gate</span><span className="font-mono">{threshold.toFixed(2)}</span></div>
          <input type="range" min={0.1} max={0.9} step={0.02} value={threshold} onChange={(e) => setThreshold(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Decision Threshold" />
        </div>
      )}
    </div>
  );
}

/** 6. Unsupervised Clustering & Centroids Sandbox */
export function ClusteringCentroidsVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [kCount, setKCount] = useState(3);
  const [spread, setSpread] = useState(1.0);

  const k = mode === 'narration' ? (visualPhase <= 1 ? 2 : 3) : kCount;
  const sp = mode === 'narration' ? 0.95 : spread;

  const centers = useMemo(
    () => [
      { x: 155, y: 120 },
      { x: 345, y: 82 },
      { x: 480, y: 158 },
      { x: 255, y: 185 },
    ].slice(0, k),
    [k],
  );

  const offsets = [[-24, -18], [18, -22], [28, 12], [-18, 24], [6, 8], [-30, 6]];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
        <span>Groups K = <strong style={{ color: 'var(--fg)' }}>{k}</strong></span>
        <span>Cluster Spread = <strong style={{ color: 'var(--accent-blue)' }}>{sp.toFixed(2)}×</strong></span>
      </div>

      <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 640 230" className="h-auto w-full">
          {centers.map((c, idx) => (
            <g key={idx}>
              <circle cx={c.x} cy={c.y} r={44 * sp} fill="var(--accent-blue-soft)" stroke="var(--accent-blue)" strokeWidth="1.5" strokeDasharray="4 4" />
              {offsets.map(([dx, dy], j) => (
                <circle key={j} cx={c.x + dx * sp} cy={c.y + dy * sp} r="4.8" fill="var(--fg)" stroke="var(--bg)" strokeWidth="1.2" />
              ))}
              <circle cx={c.x} cy={c.y} r="7" fill="var(--accent-blue)" stroke="var(--bg)" strokeWidth="2" />
            </g>
          ))}
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Number of Clusters (K)</span><span className="font-mono">K = {kCount}</span></div>
            <input type="range" min={2} max={4} step={1} value={kCount} onChange={(e) => setKCount(parseInt(e.target.value, 10))} className="studio-slider w-full" aria-label="Cluster Count" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Cluster Dispersion</span><span className="font-mono">{spread.toFixed(2)}×</span></div>
            <input type="range" min={0.6} max={1.35} step={0.05} value={spread} onChange={(e) => setSpread(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Cluster Dispersion" />
          </div>
        </div>
      )}
    </div>
  );
}

/** 7. Reinforcement Learning Discount Horizon & Value Grid Sandbox */
export function RlPolicyVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [gamma, setGamma] = useState(0.85);
  const g = mode === 'narration' ? (visualPhase <= 1 ? 0.35 : 0.9) : gamma;

  const cells = useMemo(() => {
    const out: { r: number; c: number; val: number; special?: 'goal' | 'hazard' | 'start' }[] = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        if (r === 0 && c === 3) {
          out.push({ r, c, val: 10, special: 'goal' });
        } else if (r === 1 && c === 2) {
          out.push({ r, c, val: -5, special: 'hazard' });
        } else {
          const dist = (3 - c) + r;
          out.push({ r, c, val: 10 * Math.pow(g, dist), special: r === 2 && c === 0 ? 'start' : undefined });
        }
      }
    }
    return out;
  }, [g]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
        <span>Discount Factor γ = <strong style={{ color: 'var(--fg)' }}>{g.toFixed(2)}</strong></span>
        <span>Horizon: <strong style={{ color: 'var(--accent-blue)' }}>{g < 0.5 ? 'Short-Sighted' : 'Long-Term Planner'}</strong></span>
      </div>

      <div className="grid grid-cols-4 gap-2 rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        {cells.map((cell) => {
          const isGoal = cell.special === 'goal';
          const isHazard = cell.special === 'hazard';
          const intensity = Math.max(0, Math.min(1, cell.val / 10));
          return (
            <div
              key={`${cell.r}-${cell.c}`}
              className="flex flex-col items-center justify-center rounded-xl border py-4 text-center"
              style={{
                borderColor: isGoal ? 'var(--ok)' : isHazard ? 'var(--danger)' : 'var(--border)',
                backgroundColor: isGoal
                  ? 'var(--ok-soft)'
                  : isHazard
                    ? 'var(--danger-soft)'
                    : intensity > 0.35
                      ? 'var(--accent-blue-soft)'
                      : 'var(--surface)',
              }}
            >
              <span className="text-[10px] font-semibold uppercase" style={{ color: 'var(--fg-muted)' }}>
                {isGoal ? 'Goal' : isHazard ? 'Hazard' : cell.special === 'start' ? 'Agent' : 'State'}
              </span>
              <span className="mt-0.5 font-mono text-sm font-semibold">
                {cell.val >= 0 ? `+${cell.val.toFixed(1)}` : cell.val.toFixed(1)}
              </span>
            </div>
          );
        })}
      </div>

      {mode === 'sandbox' && (
        <div className="rounded-xl border p-4" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="mb-1.5 flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Discount Factor γ (Patience)</span><span className="font-mono">{gamma.toFixed(2)}</span></div>
          <input type="range" min={0.2} max={0.98} step={0.02} value={gamma} onChange={(e) => setGamma(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Discount Factor" />
        </div>
      )}
    </div>
  );
}

/** 8. Time Series Trend, Seasonality & Smoothing Sandbox */
export function TimeSeriesVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [seasonAmp, setSeasonAmp] = useState(0.65);
  const [smoothing, setSmoothing] = useState(0.5);

  const amp = mode === 'narration' ? (visualPhase <= 1 ? 0.8 : 0.55) : seasonAmp;
  const sm = mode === 'narration' ? 0.55 : smoothing;

  const rawPath = useMemo(
    () =>
      makeCurvePath(
        (t) => 1.0 + 0.32 * t + amp * Math.sin(t * 2.3) + (1 - sm) * 0.25 * Math.sin(t * 11),
        0, 6, 4.2,
      ),
    [amp, sm],
  );
  const trendPath = useMemo(() => makeCurvePath((t) => 1.0 + 0.32 * t, 0, 6, 4.2), []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
        <span>Seasonality = <strong style={{ color: 'var(--fg)' }}>{Math.round(amp * 100)}%</strong></span>
        <span>Smoothing α = <strong style={{ color: 'var(--accent-blue)' }}>{sm.toFixed(2)}</strong></span>
      </div>

      <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 640 240" className="h-auto w-full">
          <line x1="36" y1="214" x2="604" y2="214" stroke="var(--series-axis)" />
          <path d={trendPath} fill="none" stroke="var(--series-secondary)" strokeWidth="2" strokeDasharray="6 4" />
          <path d={rawPath} fill="none" stroke="var(--accent-blue)" strokeWidth="2.8" strokeLinecap="round" />
          <text x="50" y="30" fill="var(--series-secondary)" fontSize="11">Underlying Trend</text>
          <text x="190" y="30" fill="var(--accent-blue)" fontSize="11" fontWeight="600">Smoothed Signal + Seasonality</text>
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Seasonal Amplitude</span><span className="font-mono">{Math.round(seasonAmp * 100)}%</span></div>
            <input type="range" min={0} max={1} step={0.05} value={seasonAmp} onChange={(e) => setSeasonAmp(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Seasonal Amplitude" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Smoothing Strength</span><span className="font-mono">{smoothing.toFixed(2)}</span></div>
            <input type="range" min={0.1} max={0.95} step={0.05} value={smoothing} onChange={(e) => setSmoothing(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Smoothing Strength" />
          </div>
        </div>
      )}
    </div>
  );
}

/** 9. ML Systems, Production Drift & Monitoring Sandbox */
export function MlSystemsVisual({ mode, visualPhase }: DomainSandboxProps) {
  const [driftRate, setDriftRate] = useState(0.45);
  const [refreshCadence, setRefreshCadence] = useState(0.6);

  const drift = mode === 'narration' ? (visualPhase <= 1 ? 0.65 : 0.3) : driftRate;
  const refresh = mode === 'narration' ? 0.65 : refreshCadence;

  const accPath = useMemo(
    () =>
      makeCurvePath(
        (t) => {
          const cycle = refresh > 0.2 ? t % (4.5 - refresh * 3.1) : t;
          return Math.max(0.45, 0.94 - drift * 0.14 * cycle);
        },
        0, 6, 1.05,
      ),
    [drift, refresh],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap justify-between text-xs font-mono" style={{ color: 'var(--fg-muted)' }}>
        <span>Data Drift = <strong style={{ color: 'var(--warn)' }}>{Math.round(drift * 100)}%</strong></span>
        <span>Refresh Cadence = <strong style={{ color: 'var(--ok)' }}>{Math.round(refresh * 100)}%</strong></span>
      </div>

      <div className="overflow-hidden rounded-xl border p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}>
        <svg viewBox="0 0 640 240" className="h-auto w-full">
          <line x1="36" y1="214" x2="604" y2="214" stroke="var(--series-axis)" />
          <line x1="36" y1="115" x2="604" y2="115" stroke="var(--warn)" strokeDasharray="5 5" opacity="0.7" />
          <text x="50" y="108" fill="var(--warn)" fontSize="10.5">Alert SLA Threshold</text>
          <path d={accPath} fill="none" stroke="var(--series-primary)" strokeWidth="2.8" />
          <text x="50" y="28" fill="var(--fg)" fontSize="11" fontWeight="600">Live Production Performance Over Time</text>
        </svg>
      </div>

      {mode === 'sandbox' && (
        <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-elevated)' }}>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Real-World Drift Rate</span><span className="font-mono">{Math.round(driftRate * 100)}%</span></div>
            <input type="range" min={0.1} max={1} step={0.05} value={driftRate} onChange={(e) => setDriftRate(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Data Drift Rate" />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs"><span style={{ color: 'var(--fg-muted)' }}>Model Retraining Cadence</span><span className="font-mono">{Math.round(refreshCadence * 100)}%</span></div>
            <input type="range" min={0.1} max={0.95} step={0.05} value={refreshCadence} onChange={(e) => setRefreshCadence(parseFloat(e.target.value))} className="studio-slider w-full" aria-label="Retraining Cadence" />
          </div>
        </div>
      )}
    </div>
  );
}
