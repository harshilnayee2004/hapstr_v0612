/**
 * Shared design-system primitives for the Realtor (/app) and Admin (/admin) dashboards.
 * Tokens live in src/styles/design-tokens.css (--ds-*). Presentation only — no data fetching.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const cx = (...c) => c.filter(Boolean).join(' ');

/** White surface, hairline border, radius 12, shadow-1; optional hover lift. */
export function Card({ as: Tag = 'section', className = '', lift = false, children, style, ...rest }) {
  return (
    <Tag
      className={cx(
        'rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1',
        lift && 'ds-lift',
        className,
      )}
      style={style}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Section wrapper that fades + rises 8px in 240ms, staggered by index. */
export function Enter({ i = 0, stagger = 40, as: Tag = 'div', className = '', children, ...rest }) {
  return (
    <Tag
      className={cx('ds-enter', className)}
      style={{ '--ds-i': Math.min(i, 5), '--ds-stagger': `${stagger}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Count-up once on first load (600ms). Off under reduced motion. */
export function useCountUp(value, { duration = 600, enabled = true } = {}) {
  const reduce = useReducedMotion();
  const done = useRef(false);
  const [shown, setShown] = useState(() => (enabled && !reduce && Number.isFinite(value) ? 0 : value));
  useEffect(() => {
    if (!Number.isFinite(value)) { setShown(value); return undefined; }
    if (done.current || !enabled || reduce) { setShown(value); return undefined; }
    done.current = true;
    let raf;
    const start = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, enabled, reduce]);
  return shown;
}

/** ▲/▼/— + words. Colour only when direction is clearly good/bad. */
export function DeltaLine({ delta, goodWhenUp = true, suffix = '', className = '' }) {
  if (!delta) return null;
  const { direction, text } = delta;
  const color =
    direction === 'flat' || direction === 'new' || direction === 'none'
      ? 'text-ds-text-3'
      : (direction === 'up') === goodWhenUp
        ? 'text-ds-success'
        : 'text-ds-error';
  const glyph = direction === 'up' ? '▲' : direction === 'down' ? '▼' : direction === 'new' ? '' : '—';
  return (
    <p className={cx('num line-clamp-2 text-[13px] leading-5', color, className)}>
      {glyph ? <span aria-hidden className="mr-1 text-[10px]">{glyph}</span> : null}
      {text}
      {suffix ? <span className="text-ds-text-3"> {suffix}</span> : null}
    </p>
  );
}

/** 24px monochrome sparkline, no fill/axes, 3px end dot. */
export function Sparkline({ points = [], height = 24, width = 96, className = '' }) {
  if (!points || points.length < 2) return null;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = max - min || 1;
  const step = width / (points.length - 1);
  const xy = points.map((v, i) => [i * step, height - 2 - ((v - min) / span) * (height - 4)]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg className={className} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <path d={d} fill="none" stroke="var(--ds-text-1)" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="1.5" fill="var(--ds-text-1)" />
    </svg>
  );
}

/**
 * KPI: label with period, tabular value in text-1, delta in words, optional sparkline.
 * Values are never coloured.
 */
export function KpiCard({
  label,
  period,
  value,
  format = (n) => (Number.isFinite(n) ? n.toLocaleString() : n ?? '—'),
  delta,
  goodWhenUp = true,
  sub,
  spark,
  size = 'md',
  countUp = true,
  bare = false,
  className = '',
  to,
  LinkComponent,
}) {
  const shown = useCountUp(typeof value === 'number' ? value : NaN, { enabled: countUp });
  // First render after '…' → number: `shown` is still NaN for a frame; show the real value instead.
  const display = typeof value === 'number' ? format(Number.isFinite(shown) ? shown : value) : value ?? '—';
  const valueCls = size === 'lg' ? 'text-[28px] leading-9 md:text-[32px] md:leading-10' : 'text-[24px] leading-8';
  const body = (
    <>
      <p className="truncate text-[13px] leading-5 text-ds-text-2">
        {label}
        {period ? <span className="text-ds-text-3"> · {period}</span> : null}
      </p>
      <div className="mt-1 flex items-end justify-between gap-2">
        <p className={cx('num font-semibold text-ds-text-1', valueCls)}>{display}</p>
        {spark ? <Sparkline points={spark} className="mb-1.5 hidden shrink-0 sm:block" width={64} /> : null}
      </div>
      {delta ? <DeltaLine delta={delta} goodWhenUp={goodWhenUp} /> : sub ? (
        <p className="line-clamp-2 text-[13px] leading-5 text-ds-text-3">{sub}</p>
      ) : null}
    </>
  );
  const inner = cx('block min-w-0', bare ? 'px-4 py-3' : 'p-4');
  if (bare) return to && LinkComponent ? <LinkComponent to={to} className={cx(inner, 'hover:bg-[#F8FAFC] transition-colors', className)}>{body}</LinkComponent> : <div className={cx(inner, className)}>{body}</div>;
  return (
    <Card as="div" lift={Boolean(to)} className={cx('min-w-0', className)}>
      {to && LinkComponent ? <LinkComponent to={to} className={inner}>{body}</LinkComponent> : <div className={inner}>{body}</div>}
    </Card>
  );
}

/** Segmented control: 36px, surface-2 track, navy active pill that slides 200ms. */
export function Segmented({ options, value, onChange, size = 'md', className = '', ariaLabel = 'Range', full = false }) {
  const id = useId();
  const reduce = useReducedMotion();
  const h = size === 'sm' ? 'h-8' : 'h-9';
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx('inline-flex items-center rounded-[10px] bg-ds-surface-2 p-[3px]', h, full && 'flex w-full', className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange?.(opt.value)}
            className={cx(
              'tap44 relative h-full rounded-[8px] px-3 text-[13px] font-medium transition-colors duration-200',
              full && 'flex-1',
              active ? 'text-white' : 'text-ds-text-2 hover:text-ds-text-1',
            )}
          >
            {active ? (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-[8px] bg-ds-text-1 shadow-ds-1"
                transition={reduce ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              />
            ) : null}
            <span className="num relative z-10 whitespace-nowrap">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Emphasis count chip — the ONE emphasis colour. Hidden until data has loaded. */
export function CountChip({ children, loaded = true, className = '' }) {
  if (!loaded || children == null || children === 0 || children === '0') return null;
  return (
    <span className={cx('num inline-flex h-5 items-center rounded-[6px] bg-ds-emphasis-tint px-1.5 text-[12px] font-semibold text-ds-emphasis-on-tint', className)}>
      {children}
    </span>
  );
}

/** Empty state: 32px line icon, 15/600 title, 13px line, optional ghost action. */
export function EmptyState({ icon: Icon, title, description, action, compact = false, className = '' }) {
  return (
    <div className={cx('flex flex-col items-center justify-center text-center', compact ? 'py-6' : 'py-10', className)}>
      {Icon ? <Icon className={compact ? 'h-6 w-6' : 'h-8 w-8'} strokeWidth={1.5} style={{ color: 'var(--ds-icon-muted)' }} aria-hidden /> : null}
      <p className={cx('mt-3 font-semibold text-ds-text-1', compact ? 'text-[13px]' : 'text-[15px]')}>{title}</p>
      {description ? <p className="mt-1 max-w-[32ch] text-[13px] leading-5 text-ds-text-2">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Show skeletons only after 300ms; once shown keep at least 400ms (no flash). */
export function useDelayedLoading(isLoading, { delay = 300, min = 400 } = {}) {
  const [show, setShow] = useState(false);
  const shownAt = useRef(0);
  useEffect(() => {
    let t;
    if (isLoading) {
      t = setTimeout(() => { shownAt.current = Date.now(); setShow(true); }, delay);
    } else if (show) {
      const left = Math.max(0, min - (Date.now() - shownAt.current));
      t = setTimeout(() => setShow(false), left);
    }
    return () => clearTimeout(t);
  }, [isLoading, delay, min, show]);
  return show;
}

export function Skeleton({ className = '', style }) {
  return <div className={cx('ds-skel', className)} style={style} aria-hidden />;
}

/** Primary / ghost buttons on the system. */
export function buttonClass(variant = 'ghost', { full = false, size = 'md' } = {}) {
  const h = size === 'sm' ? 'h-9 px-3 text-[13px]' : 'h-11 px-4 text-[14px]';
  const base = cx('inline-flex items-center justify-center gap-2 rounded-[8px] font-semibold transition-colors duration-150 select-none', h, full && 'w-full');
  if (variant === 'primary') return cx(base, 'bg-ds-text-1 text-white hover:bg-[#1E293B]');
  if (variant === 'inverse') return cx(base, 'bg-white text-ds-text-1 hover:bg-[#F1F5F9]');
  return cx(base, 'border border-ds-border bg-ds-surface text-ds-text-1 hover:bg-ds-surface-2');
}
