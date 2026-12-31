import { motion, useReducedMotion } from 'framer-motion';
import type { SandboxKind } from '../../types/lesson';

interface BeatStoryVisualProps {
  sandboxKind: SandboxKind;
  visualPhase: number;
  isPlaying: boolean;
}

/**
 * Compact looping SVG micro-animation displayed beside the active caption beat
 * inside the redesigned 3-Beat Visual Story "Listen" tab.
 */
export function BeatStoryVisual({
  sandboxKind,
  visualPhase,
  isPlaying,
}: BeatStoryVisualProps) {
  const reduced = Boolean(useReducedMotion());
  const dur = isPlaying ? 1.8 : 3.2;

  if (
    sandboxKind === 'attention-spotlight' ||
    sandboxKind === 'scaled-attention' ||
    sandboxKind === 'multi-head-attention'
  ) {
    const beamHighlight = visualPhase % 3;
    return (
      <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
        <rect x="6" y="10" width="24" height="14" rx="4" fill="var(--accent)" />
        <text x="18" y="20" textAnchor="middle" fill="var(--accent-fg)" fontSize="7.5" fontWeight="700">Q</text>

        {[0, 1, 2].map((i) => {
          const ky = 10 + i * 24;
          const active = i === beamHighlight;
          return (
            <g key={i}>
              <motion.line
                x1="31"
                y1="17"
                x2="78"
                y2={ky + 7}
                stroke={active ? 'var(--accent-blue)' : 'var(--border-strong)'}
                strokeLinecap="round"
                initial={false}
                animate={
                  reduced
                    ? { strokeWidth: active ? 2.8 : 1.1 }
                    : { strokeWidth: active ? [2, 3.6, 2] : 1.1, opacity: active ? [0.6, 1, 0.6] : 0.45 }
                }
                transition={{ repeat: Infinity, duration: dur, ease: 'easeInOut' }}
              />
              <rect
                x="80"
                y={ky}
                width="26"
                height="14"
                rx="4"
                fill={active ? 'var(--accent-blue-soft)' : 'var(--surface)'}
                stroke={active ? 'var(--accent-blue)' : 'var(--border-strong)'}
                strokeWidth={active ? 1.6 : 1}
              />
              <text
                x="93"
                y={ky + 10}
                textAnchor="middle"
                fill={active ? 'var(--accent-blue)' : 'var(--fg-muted)'}
                fontSize="7"
                fontWeight="700"
              >
                K{i + 1}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  if (sandboxKind === 'rnn-bottleneck') {
    return (
      <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
        {/* Top row: Fading sequential chain */}
        {[0, 1, 2, 3].map((i) => (
          <g key={`r-${i}`}>
            <motion.circle
              cx={16 + i * 26}
              cy="22"
              r="7"
              fill="var(--warn)"
              initial={false}
              animate={reduced ? { opacity: 1 - i * 0.22 } : { opacity: [0.95 - i * 0.22, 0.35, 0.95 - i * 0.22] }}
              transition={{ repeat: Infinity, duration: dur, delay: i * 0.2 }}
            />
            {i < 3 && (
              <line x1={24 + i * 26} y1="22" x2={34 + i * 26} y2="22" stroke="var(--warn)" strokeWidth="1.6" />
            )}
          </g>
        ))}
        {/* Bottom row: Parallel direct arc */}
        <motion.path
          d="M 16 56 Q 55 34 94 56"
          fill="none"
          stroke="var(--accent-blue)"
          strokeWidth="2.4"
          strokeDasharray="6 4"
          initial={false}
          animate={reduced ? undefined : { strokeDashoffset: [20, 0] }}
          transition={{ repeat: Infinity, duration: dur, ease: 'linear' }}
        />
        {[16, 42, 68, 94].map((x) => (
          <circle key={x} cx={x} cy="56" r="5" fill="var(--accent-blue)" />
        ))}
      </svg>
    );
  }

  if (sandboxKind === 'positional-encoding') {
    return (
      <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
        <line x1="6" y1="38" x2="106" y2="38" stroke="var(--series-grid)" strokeWidth="1" />
        <motion.path
          d="M 6 38 Q 22 10, 38 38 T 70 38 T 102 38"
          fill="none"
          stroke="var(--accent-blue)"
          strokeWidth="2.2"
          initial={false}
          animate={reduced ? undefined : { x: [0, 8, 0] }}
          transition={{ repeat: Infinity, duration: dur * 1.4, ease: 'easeInOut' }}
        />
        <motion.path
          d="M 6 24 Q 30 56, 56 38 T 106 38"
          fill="none"
          stroke="var(--fg)"
          strokeWidth="1.6"
          strokeDasharray="4 3"
          opacity="0.7"
          initial={false}
          animate={reduced ? undefined : { x: [0, -6, 0] }}
          transition={{ repeat: Infinity, duration: dur * 1.8, ease: 'easeInOut' }}
        />
      </svg>
    );
  }

  if (sandboxKind === 'vector-dot-product' || sandboxKind === 'matrix-transform') {
    return (
      <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
        <line x1="18" y1="62" x2="98" y2="62" stroke="var(--series-axis)" strokeWidth="1" />
        <line x1="18" y1="62" x2="18" y2="12" stroke="var(--series-axis)" strokeWidth="1" />
        <line x1="18" y1="62" x2="86" y2="34" stroke="var(--fg)" strokeWidth="2.4" strokeLinecap="round" />
        <motion.line
          x1="18"
          y1="62"
          x2="74"
          y2="16"
          stroke="var(--accent-blue)"
          strokeWidth="2.4"
          strokeLinecap="round"
          style={{ transformOrigin: '18px 62px' }}
          initial={false}
          animate={reduced ? undefined : { rotate: [0, 22, -6, 0] }}
          transition={{ repeat: Infinity, duration: dur * 1.5, ease: 'easeInOut' }}
        />
        <circle cx="18" cy="62" r="3" fill="var(--fg)" />
      </svg>
    );
  }

  if (sandboxKind === 'softmax-explorer' || sandboxKind === 'embeddings-tokenizer') {
    const heights = [18, 48, 28, 12];
    return (
      <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
        {heights.map((h, i) => (
          <motion.rect
            key={i}
            x={14 + i * 23}
            y={64 - h}
            width="16"
            height={h}
            rx="4"
            fill={i === 1 ? 'var(--accent-blue)' : 'var(--fg-muted)'}
            opacity={i === 1 ? 0.95 : 0.4}
            style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}
            initial={false}
            animate={
              reduced
                ? undefined
                : { scaleY: i === 1 ? [0.75, 1.15, 0.75] : [1.05, 0.7, 1.05] }
            }
            transition={{ repeat: Infinity, duration: dur, ease: 'easeInOut' }}
          />
        ))}
        <line x1="8" y1="64" x2="104" y2="64" stroke="var(--series-axis)" strokeWidth="1" />
      </svg>
    );
  }

  if (sandboxKind === 'transformer-block') {
    return (
      <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
        <rect x="28" y="12" width="56" height="18" rx="5" fill="var(--surface-elevated)" stroke="var(--fg)" strokeWidth="1.4" />
        <text x="56" y="24" textAnchor="middle" fill="var(--fg)" fontSize="7" fontWeight="700">FFN + Norm</text>
        <rect x="28" y="44" width="56" height="18" rx="5" fill="var(--accent-blue-soft)" stroke="var(--accent-blue)" strokeWidth="1.4" />
        <text x="56" y="56" textAnchor="middle" fill="var(--accent-blue)" fontSize="7" fontWeight="700">Attention</text>
        <motion.path
          d="M 28 53 C 8 53, 8 21, 28 21"
          fill="none"
          stroke="var(--ok)"
          strokeWidth="2"
          strokeDasharray="5 3"
          initial={false}
          animate={reduced ? undefined : { strokeDashoffset: [16, 0] }}
          transition={{ repeat: Infinity, duration: dur, ease: 'linear' }}
        />
        <line x1="56" y1="44" x2="56" y2="30" stroke="var(--fg-muted)" strokeWidth="1.5" />
      </svg>
    );
  }

  if (sandboxKind === 'gradient-descent') {
    return (
      <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
        <path d="M 10 16 Q 56 82 102 16" fill="none" stroke="var(--series-primary)" strokeWidth="2.2" />
        <motion.circle
          r="5.5"
          fill="var(--accent-blue)"
          initial={false}
          animate={
            reduced
              ? { cx: 56, cy: 49 }
              : { cx: [24, 56, 72, 56], cy: [28, 49, 44, 49] }
          }
          transition={{ repeat: Infinity, duration: dur * 1.4, ease: 'easeInOut' }}
        />
      </svg>
    );
  }

  // Generic crisp pulsing signal beat visual
  return (
    <svg viewBox="0 0 112 76" className="h-[76px] w-[112px] shrink-0" aria-hidden="true">
      <line x1="10" y1="60" x2="102" y2="60" stroke="var(--series-axis)" strokeWidth="1" />
      <motion.path
        d="M 12 52 Q 36 16, 56 38 T 100 22"
        fill="none"
        stroke="var(--accent-blue)"
        strokeWidth="2.4"
        strokeLinecap="round"
        initial={false}
        animate={reduced ? undefined : { pathLength: [0.25, 1, 0.25] }}
        transition={{ repeat: Infinity, duration: dur * 1.5, ease: 'easeInOut' }}
      />
      <circle cx="56" cy="38" r="4" fill="var(--fg)" />
    </svg>
  );
}
