import { motion, useReducedMotion } from 'framer-motion';
import type {
  CompanionDisplayMode,
  CompanionId,
  CompanionMood,
} from '../../lib/companionStore';

interface CompanionFigureProps {
  companion: CompanionId;
  displayMode?: CompanionDisplayMode;
  mood?: CompanionMood;
  message?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
  title?: string;
  powerBadge?: string;
}

const SIZE_MAP = {
  xs: { full: 46, badge: 28 },
  sm: { full: 74, badge: 34 },
  md: { full: 98, badge: 40 },
  lg: { full: 124, badge: 48 },
};

function ScoutFullSvg({ mood, reduced }: { mood: CompanionMood; reduced: boolean }) {
  const exciting = mood === 'exploring' || mood === 'celebrating';
  const empathetic = mood === 'empathetic';

  return (
    <svg viewBox="0 0 124 132" className="h-full w-full" aria-hidden="true">
      {/* Ground shadow (GPU transform scaleX instead of SVG rx animation) */}
      <motion.ellipse
        cx="62"
        cy="122"
        rx="26"
        ry="5"
        fill="var(--border-strong)"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        initial={false}
        animate={reduced ? undefined : { scaleX: exciting ? [1, 0.82, 1] : [1, 0.94, 1] }}
        transition={{ repeat: Infinity, duration: exciting ? 0.9 : 2.8, ease: 'easeInOut' }}
      />

      {/* Articulated rover treads */}
      <g>
        <rect x="38" y="103" width="18" height="14" rx="5" fill="var(--surface-elevated)" stroke="var(--fg)" strokeWidth="2.2" />
        <rect x="68" y="103" width="18" height="14" rx="5" fill="var(--surface-elevated)" stroke="var(--fg)" strokeWidth="2.2" />
        <circle cx="47" cy="110" r="2.5" fill="var(--fg)" />
        <circle cx="77" cy="110" r="2.5" fill="var(--fg)" />
      </g>

      {/* Main articulated torso + head group */}
      <motion.g
        initial={false}
        animate={
          reduced
            ? undefined
            : {
                y: exciting ? [0, -6, 0] : [0, -2.5, 0],
                rotate: empathetic ? -4 : 0,
              }
        }
        style={{ transformBox: 'fill-box', transformOrigin: '50% 85%' }}
        transition={{ repeat: Infinity, duration: exciting ? 0.9 : 2.8, ease: 'easeInOut' }}
      >
        {/* Left articulated arm */}
        <motion.g
          initial={false}
          style={{ transformOrigin: '36px 73px' }}
          animate={
            reduced
              ? undefined
              : {
                  rotate: exciting ? [-8, -32, -8] : empathetic ? [8, 14, 8] : [0, -6, 0],
                }
          }
          transition={{ repeat: Infinity, duration: exciting ? 0.75 : 3.0, ease: 'easeInOut' }}
        >
          <path d="M 36 73 L 22 82 L 19 70" fill="none" stroke="var(--fg)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="67" r="3.8" fill="var(--surface-elevated)" stroke="var(--fg)" strokeWidth="2" />
        </motion.g>

        {/* Right articulated arm (waves cleanly inside viewBox bounds) */}
        <motion.g
          initial={false}
          style={{ transformOrigin: '88px 73px' }}
          animate={
            reduced
              ? undefined
              : {
                  rotate: exciting ? [-6, 22, -6] : mood === 'warning' ? [8, 18, 8] : [0, 6, 0],
                }
          }
          transition={{ repeat: Infinity, duration: exciting ? 0.7 : 3.0, ease: 'easeInOut' }}
        >
          <path d="M 88 73 L 101 65 L 103 52" fill="none" stroke="var(--fg)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="103" cy="49" r="3.8" fill="var(--surface-elevated)" stroke="var(--accent-blue)" strokeWidth="2" />
        </motion.g>

        {/* Compact boxy chassis */}
        <rect x="36" y="61" width="52" height="42" rx="10" fill="var(--surface-elevated)" stroke="var(--fg)" strokeWidth="2.4" />
        <rect x="46" y="71" width="32" height="16" rx="4" fill="var(--canvas-bg)" stroke="var(--border-strong)" strokeWidth="1.4" />
        {/* Chest telemetry bar (GPU scaleX from left edge) */}
        <motion.rect
          x="50"
          y="76"
          width="24"
          height="6"
          rx="2"
          fill={mood === 'celebrating' ? 'var(--ok)' : mood === 'warning' ? 'var(--warn)' : 'var(--accent-blue)'}
          style={{ transformBox: 'fill-box', transformOrigin: '0% 50%' }}
          initial={false}
          animate={reduced ? undefined : { scaleX: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
        />

        {/* Neck stem */}
        <line x1="62" y1="61" x2="62" y2="49" stroke="var(--fg)" strokeWidth="3" />

        {/* Tilting optical head */}
        <motion.g
          initial={false}
          style={{ transformOrigin: '62px 47px' }}
          animate={
            reduced
              ? undefined
              : {
                  rotate: empathetic ? -9 : exciting ? [-4, 5, -4] : [-2, 3, -2],
                }
          }
          transition={{ repeat: Infinity, duration: exciting ? 1.4 : 3.6, ease: 'easeInOut' }}
        >
          <line x1="62" y1="23" x2="62" y2="12" stroke="var(--fg)" strokeWidth="2" />
          <circle
            cx="62"
            cy="10"
            r="3.5"
            fill={mood === 'celebrating' ? 'var(--ok)' : 'var(--accent-blue)'}
          />
          <rect x="33" y="23" width="27" height="24" rx="8" fill="var(--surface)" stroke="var(--fg)" strokeWidth="2.4" />
          <rect x="64" y="23" width="27" height="24" rx="8" fill="var(--surface)" stroke="var(--fg)" strokeWidth="2.4" />
          <line x1="60" y1="35" x2="64" y2="35" stroke="var(--fg)" strokeWidth="2.5" />

          {/* Expressive blinking pupils using GPU scaleY */}
          <motion.ellipse
            cx="47"
            cy="35"
            rx="5.5"
            ry="5.5"
            fill="var(--fg)"
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={false}
            animate={reduced ? undefined : { scaleY: [1, 1, 0.15, 1] }}
            transition={{ repeat: Infinity, duration: 4.2, times: [0, 0.9, 0.94, 1] }}
          />
          <motion.ellipse
            cx="77"
            cy="35"
            rx="5.5"
            ry="5.5"
            fill="var(--fg)"
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={false}
            animate={reduced ? undefined : { scaleY: [1, 1, 0.15, 1] }}
            transition={{ repeat: Infinity, duration: 4.2, times: [0, 0.9, 0.94, 1] }}
          />
          <circle cx="48.5" cy="33.5" r="1.6" fill="var(--bg)" />
          <circle cx="78.5" cy="33.5" r="1.6" fill="var(--bg)" />
        </motion.g>
      </motion.g>
    </svg>
  );
}

function AriaFullSvg({ mood, reduced }: { mood: CompanionMood; reduced: boolean }) {
  const celebrating = mood === 'celebrating';
  return (
    <svg viewBox="0 0 124 132" className="h-full w-full" aria-hidden="true">
      {/* Hover shadow */}
      <motion.ellipse
        cx="62"
        cy="121"
        rx="22"
        ry="4.5"
        fill="var(--border-strong)"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        initial={false}
        animate={reduced ? undefined : { scaleX: [1, 0.74, 1], opacity: [0.6, 0.35, 0.6] }}
        transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
      />

      {/* Sweeping geometric orbital ring */}
      <motion.ellipse
        cx="62"
        cy="69"
        rx="44"
        ry="14"
        fill="none"
        stroke={celebrating ? 'var(--ok)' : 'var(--accent-blue)'}
        strokeWidth="1.6"
        strokeDasharray="6 4"
        style={{ transformOrigin: '62px 69px' }}
        initial={false}
        animate={reduced ? undefined : { rotate: celebrating ? [0, 360] : [-12, 12, -12] }}
        transition={{ repeat: Infinity, duration: celebrating ? 4 : 5.5, ease: 'linear' }}
      />

      {/* Floating sleek oval chassis */}
      <motion.g
        initial={false}
        animate={
          reduced
            ? undefined
            : {
                y: celebrating ? [0, -8, 0] : [0, -5, 0],
                rotate: mood === 'empathetic' ? -5 : 0,
              }
        }
        style={{ transformOrigin: '62px 65px' }}
        transition={{ repeat: Infinity, duration: celebrating ? 1.1 : 3.2, ease: 'easeInOut' }}
      >
        {/* Sleek floating side fins using rotate transform */}
        <motion.path
          d="M 29 65 Q 20 77 28 91"
          fill="none"
          stroke="var(--fg)"
          strokeWidth="2.8"
          strokeLinecap="round"
          style={{ transformOrigin: '29px 65px' }}
          initial={false}
          animate={reduced ? undefined : { rotate: celebrating ? [0, 28, 0] : [0, 6, 0] }}
          transition={{ repeat: Infinity, duration: celebrating ? 1.1 : 3.2, ease: 'easeInOut' }}
        />
        <motion.path
          d="M 95 65 Q 104 77 96 91"
          fill="none"
          stroke="var(--fg)"
          strokeWidth="2.8"
          strokeLinecap="round"
          style={{ transformOrigin: '95px 65px' }}
          initial={false}
          animate={reduced ? undefined : { rotate: celebrating ? [0, -28, 0] : [0, -6, 0] }}
          transition={{ repeat: Infinity, duration: celebrating ? 1.1 : 3.2, ease: 'easeInOut' }}
        />

        {/* Lower tapered pod */}
        <path
          d="M 38 63 C 38 97, 48 107, 62 107 C 76 107, 86 97, 86 63 Z"
          fill="var(--surface-elevated)"
          stroke="var(--fg)"
          strokeWidth="2.4"
        />
        <line x1="50" y1="85" x2="74" y2="85" stroke="var(--border-strong)" strokeWidth="2" strokeLinecap="round" />

        {/* Sleek oval head */}
        <motion.g
          initial={false}
          style={{ transformOrigin: '62px 43px' }}
          animate={reduced ? undefined : { rotate: celebrating ? [0, 5, -5, 0] : [0, 2.5, 0] }}
          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
        >
          <ellipse cx="62" cy="41" rx="26" ry="20" fill="var(--surface)" stroke="var(--fg)" strokeWidth="2.4" />
          <rect x="42" y="32" width="40" height="17" rx="8.5" fill="var(--fg)" />
          <motion.circle
            cx="53"
            cy="40.5"
            r="3.2"
            fill={celebrating ? 'var(--ok)' : 'var(--accent-blue)'}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={false}
            animate={reduced ? undefined : { scaleY: [1, 1, 0.2, 1] }}
            transition={{ repeat: Infinity, duration: 4.5, times: [0, 0.91, 0.95, 1] }}
          />
          <motion.circle
            cx="71"
            cy="40.5"
            r="3.2"
            fill={celebrating ? 'var(--ok)' : 'var(--accent-blue)'}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={false}
            animate={reduced ? undefined : { scaleY: [1, 1, 0.2, 1] }}
            transition={{ repeat: Infinity, duration: 4.5, times: [0, 0.91, 0.95, 1] }}
          />
        </motion.g>
      </motion.g>
    </svg>
  );
}

function BramFullSvg({ mood, reduced }: { mood: CompanionMood; reduced: boolean }) {
  const empathetic = mood === 'empathetic';
  return (
    <svg viewBox="0 0 124 132" className="h-full w-full" aria-hidden="true">
      <ellipse cx="62" cy="123" rx="25" ry="4.5" fill="var(--border-strong)" />

      {/* Tall articulated legs */}
      <line x1="50" y1="97" x2="47" y2="120" stroke="var(--fg)" strokeWidth="3.2" strokeLinecap="round" />
      <line x1="74" y1="97" x2="77" y2="120" stroke="var(--fg)" strokeWidth="3.2" strokeLinecap="round" />
      <line x1="42" y1="120" x2="52" y2="120" stroke="var(--fg)" strokeWidth="3" strokeLinecap="round" />
      <line x1="72" y1="120" x2="82" y2="120" stroke="var(--fg)" strokeWidth="3" strokeLinecap="round" />

      {/* Lantern-bot body leaning in attentively */}
      <motion.g
        initial={false}
        style={{ transformOrigin: '62px 97px' }}
        animate={
          reduced
            ? undefined
            : {
                rotate: empathetic ? [0, 6, 4] : [0, 1.5, -1.5, 0],
                y: [0, -2, 0],
              }
        }
        transition={{ repeat: Infinity, duration: empathetic ? 2.4 : 3.8, ease: 'easeInOut' }}
      >
        <path d="M 40 63 Q 28 77 34 91" fill="none" stroke="var(--fg)" strokeWidth="3" strokeLinecap="round" />
        <motion.path
          d="M 84 63 Q 98 69 104 59"
          fill="none"
          stroke="var(--fg)"
          strokeWidth="3"
          strokeLinecap="round"
          initial={false}
          animate={reduced ? undefined : { rotate: empathetic ? [0, -10, 0] : [0, 5, 0] }}
          style={{ transformOrigin: '84px 63px' }}
          transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
        />

        {/* Lantern torso */}
        <rect x="40" y="49" width="44" height="48" rx="14" fill="var(--surface-elevated)" stroke="var(--fg)" strokeWidth="2.4" />
        {/* Warm core glow using GPU scale */}
        <motion.circle
          cx="62"
          cy="73"
          r="9"
          fill="var(--warn-soft)"
          stroke="var(--warn)"
          strokeWidth="2"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          initial={false}
          animate={reduced ? undefined : { scale: [0.92, 1.14, 0.92] }}
          transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
        />

        {/* Lantern crown head */}
        <path d="M 48 23 L 76 23 L 82 47 L 42 47 Z" fill="var(--surface)" stroke="var(--fg)" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M 54 23 Q 62 13 70 23" fill="none" stroke="var(--fg)" strokeWidth="2.2" />
        <path d="M 50 36 Q 54 32 58 36" fill="none" stroke="var(--fg)" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 66 36 Q 70 32 74 36" fill="none" stroke="var(--fg)" strokeWidth="2.4" strokeLinecap="round" />
      </motion.g>
    </svg>
  );
}

function EntropyFullSvg({ mood, reduced }: { mood: CompanionMood; reduced: boolean }) {
  const warning = mood === 'warning';
  return (
    <svg viewBox="0 0 124 132" className="h-full w-full" aria-hidden="true">
      <ellipse cx="62" cy="122" rx="22" ry="4" fill="var(--border-strong)" />

      {/* Fractured outer forgetting-curve ring */}
      <motion.circle
        cx="62"
        cy="63"
        r="44"
        fill="none"
        stroke={warning ? 'var(--warn)' : 'var(--border-strong)'}
        strokeWidth="2"
        strokeDasharray="18 8 6 8"
        style={{ transformOrigin: '62px 63px' }}
        initial={false}
        animate={reduced ? undefined : { rotate: [0, 360] }}
        transition={{ repeat: Infinity, duration: warning ? 6 : 16, ease: 'linear' }}
      />

      {/* Floating hourglass figure */}
      <motion.g
        initial={false}
        style={{ transformOrigin: '62px 63px' }}
        animate={
          reduced
            ? undefined
            : {
                y: warning ? [0, -6, 0] : [0, -3, 0],
                rotate: warning ? [-4, 4, -4] : 0,
              }
        }
        transition={{ repeat: Infinity, duration: warning ? 1.2 : 3.2, ease: 'easeInOut' }}
      >
        <rect x="38" y="25" width="48" height="7" rx="3.5" fill="var(--fg)" />
        <rect x="38" y="94" width="48" height="7" rx="3.5" fill="var(--fg)" />

        <path
          d="M 43 32 L 81 32 L 66 63 L 81 94 L 43 94 L 58 63 Z"
          fill="var(--surface-elevated)"
          stroke="var(--fg)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        <path d="M 50 39 L 74 39 L 62 57 Z" fill={warning ? 'var(--warn)' : 'var(--fg-muted)'} opacity="0.7" />
        <motion.line
          x1="62"
          y1="63"
          x2="62"
          y2="87"
          stroke={warning ? 'var(--warn)' : 'var(--fg)'}
          strokeWidth="2"
          strokeDasharray="3 3"
          initial={false}
          animate={reduced ? undefined : { opacity: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 0.9, ease: 'easeInOut' }}
        />
        <path d="M 50 91 L 74 91 L 62 77 Z" fill={warning ? 'var(--warn)' : 'var(--accent-blue)'} opacity="0.85" />

        <circle cx="56" cy="45" r="2.2" fill="var(--bg)" />
        <circle cx="68" cy="45" r="2.2" fill="var(--bg)" />
      </motion.g>
    </svg>
  );
}

function CompanionBadgeSvg({ companion, mood }: { companion: CompanionId; mood: CompanionMood }) {
  const accent =
    mood === 'celebrating'
      ? 'var(--ok)'
      : mood === 'diverging'
        ? 'var(--danger)'
        : mood === 'warning'
          ? 'var(--warn)'
          : 'var(--accent-blue)';
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="12" fill="var(--surface-elevated)" stroke="var(--fg)" strokeWidth="2" />
      {companion === 'scout' && (
        <>
          <rect x="9" y="15" width="13" height="16" rx="4" fill="var(--canvas-bg)" stroke="var(--fg)" strokeWidth="2" />
          <rect x="26" y="15" width="13" height="16" rx="4" fill="var(--canvas-bg)" stroke="var(--fg)" strokeWidth="2" />
          <circle cx="15.5" cy="23" r="3" fill={accent} />
          <circle cx="32.5" cy="23" r="3" fill={accent} />
        </>
      )}
      {companion === 'aria' && (
        <>
          <rect x="9" y="16" width="30" height="16" rx="8" fill="var(--fg)" />
          <circle cx="18" cy="24" r="3" fill={accent} />
          <circle cx="30" cy="24" r="3" fill={accent} />
        </>
      )}
      {companion === 'bram' && (
        <>
          <path d="M 14 19 Q 18 14 22 19" fill="none" stroke="var(--fg)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 26 19 Q 30 14 34 19" fill="none" stroke="var(--fg)" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="24" cy="32" r="5" fill="var(--warn-soft)" stroke="var(--warn)" strokeWidth="2" />
        </>
      )}
      {companion === 'entropy' && (
        <>
          <path d="M 14 11 L 34 11 L 24 24 L 34 37 L 14 37 L 24 24 Z" fill="none" stroke="var(--fg)" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M 18 35 L 30 35 L 24 27 Z" fill={accent} />
        </>
      )}
    </svg>
  );
}

export function CompanionFigure({
  companion,
  displayMode = 'full',
  mood = 'idle',
  message,
  size = 'md',
  className = '',
  onClick,
  title,
  powerBadge,
}: CompanionFigureProps) {
  const reduced = Boolean(useReducedMotion());

  if (displayMode === 'off') return null;

  const px = SIZE_MAP[size][displayMode];
  const isInteractive = Boolean(onClick);
  const wobbleAnimate =
    reduced
      ? undefined
      : mood === 'diverging'
        ? { rotate: [-10, 10, -8, 8, -4, 4, 0], x: [-3, 3, -2, 2, 0] }
        : mood === 'celebrating'
          ? { y: [0, -7, 0], scale: [1, 1.06, 1] }
          : undefined;

  const visual = (
    <motion.div
      className="relative shrink-0 select-none overflow-hidden"
      style={{ width: px, height: px }}
      role={isInteractive ? undefined : 'img'}
      aria-label={isInteractive ? undefined : `${companion} companion (${mood})`}
      initial={false}
      animate={wobbleAnimate}
      transition={
        mood === 'diverging'
          ? { duration: 0.55, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' }
          : mood === 'celebrating'
            ? { duration: 0.7, ease: 'easeOut' }
            : undefined
      }
    >
      {displayMode === 'badge' ? (
        <CompanionBadgeSvg companion={companion} mood={mood} />
      ) : companion === 'scout' ? (
        <ScoutFullSvg mood={mood} reduced={reduced} />
      ) : companion === 'aria' ? (
        <AriaFullSvg mood={mood} reduced={reduced} />
      ) : companion === 'bram' ? (
        <BramFullSvg mood={mood} reduced={reduced} />
      ) : (
        <EntropyFullSvg mood={mood} reduced={reduced} />
      )}
    </motion.div>
  );

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {isInteractive ? (
        <button
          type="button"
          onClick={onClick}
          title={title}
          aria-label={title ?? `Trigger ${companion} companion power`}
          className="group relative flex shrink-0 touch-manipulation flex-col items-center rounded-2xl border p-1 transition hover:border-[var(--border-strong)] active:scale-95"
          style={{
            borderColor:
              mood === 'diverging'
                ? 'var(--danger)'
                : mood === 'celebrating'
                  ? 'var(--ok)'
                  : mood === 'warning'
                    ? 'var(--warn)'
                    : 'var(--border)',
            backgroundColor:
              mood === 'diverging'
                ? 'var(--danger-soft)'
                : mood === 'celebrating'
                  ? 'var(--ok-soft)'
                  : 'var(--surface)',
          }}
        >
          {visual}
          {powerBadge && (
            <span
              className="mt-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-semibold tracking-wide whitespace-nowrap uppercase"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                color: 'var(--fg)',
              }}
            >
              {powerBadge}
            </span>
          )}
        </button>
      ) : (
        visual
      )}

      {message && (
        <div
          className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
          style={{
            borderColor:
              mood === 'diverging'
                ? 'var(--danger)'
                : mood === 'warning'
                  ? 'var(--warn)'
                  : 'var(--border)',
            backgroundColor:
              mood === 'diverging'
                ? 'var(--danger-soft)'
                : mood === 'warning'
                  ? 'var(--warn-soft)'
                  : 'var(--surface-elevated)',
            color: 'var(--fg)',
          }}
        >
          {message}
        </div>
      )}
    </div>
  );
}
