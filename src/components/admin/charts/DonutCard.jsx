/**
 * DonutCard — part-of-whole for ONE total. Presentation only.
 *
 * Props
 *  title       string   "Signups by role"
 *  period      string   "Last 7 days" (shown top-right; say "Now" for current-state mixes)
 *  unit        string   centre label under the total, e.g. "signups"
 *  rows        [{ key, label, count, color?, hatch? }]  in meaning order; zero rows are dropped,
 *              more than 5 non-zero rows fold the smallest into "Other"
 *  status      'loading' | 'error' | 'ready'
 *  capped      boolean  total is a lower bound → "24+" and a caption
 *  caption     string   provenance line, e.g. "Registered accounts · internal excluded"
 *  footnote    node     optional extra line under the legend (e.g. deltas in words)
 *  emptyText   string   shown when the total is 0
 *  onRetry     fn       error state retry
 *
 * Rules: total = sum of rows; % only when n ≥ 10 (small samples show counts only);
 * one non-zero slice → a sentence instead of a full ring; legend is real text with
 * count + %; hatch (not colour) marks "Other"; svg wrapper has role="img" + full label.
 */
import { useId, useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Sector, Tooltip } from 'recharts';
import { useReducedMotion } from 'framer-motion';
import { AlertTriangle, PieChart as PieIcon } from 'lucide-react';
import { Card, EmptyState, Skeleton } from '@/components/ds';
import { CHART_MS, DIM_OPACITY, DS, fmtCount, shareLabels, swatchStyle } from './chartTheme';
import HatchPattern from './HatchPattern';

const SIZE = 144; // outer diameter
const OUTER = 72;
const INNER = 56; // 16px ring
const MIN_N_FOR_PCT = 10;
const MAX_SLICES = 5;

function foldRows(rows) {
  const nonZero = rows.filter((r) => Number.isFinite(r.count) && r.count > 0);
  if (nonZero.length <= MAX_SLICES + 1) return nonZero;
  const sorted = [...nonZero].sort((a, b) => b.count - a.count);
  const keep = sorted.slice(0, MAX_SLICES);
  const rest = sorted.slice(MAX_SLICES);
  return [...keep, { key: '__other', label: 'Other', hatch: true, count: rest.reduce((s, r) => s + r.count, 0) }];
}

function ActiveSlice(props) {
  // Highlighted slice grows 3px outward; the rest dim (see Cell opacity).
  return <Sector {...props} outerRadius={props.outerRadius + 3} />;
}

function DonutTooltip({ active, payload, showPct, shares, rowsKeyIndex }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]?.payload;
  if (!p) return null;
  const share = shares[rowsKeyIndex.get(p.key)];
  return (
    <div className="rounded-[8px] border border-ds-border bg-ds-surface px-2.5 py-1.5 text-[12px] leading-4 text-ds-text-1 shadow-ds-2">
      <span className="font-semibold">{p.label}</span>
      <span className="num ml-1.5">{fmtCount(p.count)}</span>
      {showPct && share ? <span className="num ml-1 text-ds-text-3">({share})</span> : null}
    </div>
  );
}

export function DonutSkeleton() {
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center" aria-hidden>
      <div
        className="ds-skel shrink-0 !rounded-full"
        style={{
          width: SIZE,
          height: SIZE,
          WebkitMaskImage: `radial-gradient(circle, transparent ${INNER - 0.5}px, #000 ${INNER}px)`,
          maskImage: `radial-gradient(circle, transparent ${INNER - 0.5}px, #000 ${INNER}px)`,
        }}
      />
      <div className="w-full min-w-0 flex-1 space-y-3">
        {[72, 56, 40].map((w) => <Skeleton key={w} className="h-3" style={{ width: `${w}%` }} />)}
      </div>
    </div>
  );
}

export default function DonutCard({
  title,
  period,
  unit = '',
  rows = [],
  status = 'ready',
  capped = false,
  caption,
  footnote,
  emptyText = 'No data yet',
  onRetry,
  className = '',
}) {
  const reduce = useReducedMotion();
  const patternId = `hatch-${useId().replace(/[:]/g, '')}`;
  const [activeKey, setActiveKey] = useState(null);

  const slices = useMemo(() => foldRows(rows), [rows]);
  const total = slices.reduce((s, r) => s + r.count, 0);
  const shares = useMemo(() => shareLabels(slices.map((s) => s.count)), [slices]);
  const keyIndex = useMemo(() => new Map(slices.map((s, i) => [s.key, i])), [slices]);
  const showPct = total >= MIN_N_FOR_PCT;
  const activeIndex = activeKey != null && keyIndex.has(activeKey) ? keyIndex.get(activeKey) : undefined;
  const active = activeIndex != null ? slices[activeIndex] : null;
  const totalLabel = `${fmtCount(total)}${capped ? '+' : ''}`;

  const summary = `${title}${period ? `, ${period.toLowerCase()}` : ''}: ${totalLabel} ${unit}. `
    + slices.map((s, i) => `${s.label} ${fmtCount(s.count)}${showPct && shares[i] ? ` (${shares[i]})` : ''}`).join(', ')
    + '.';

  let body;
  if (status === 'loading') {
    body = <DonutSkeleton />;
  } else if (status === 'error') {
    body = (
      <div className="flex min-h-[144px] flex-col items-center justify-center gap-2 text-center" role="status">
        <AlertTriangle className="h-5 w-5 text-ds-error" aria-hidden />
        <p className="text-[14px] text-ds-text-1">Couldn’t load {title.toLowerCase()}.</p>
        {onRetry ? <button type="button" onClick={onRetry} className="text-[14px] font-semibold text-ds-text-1 underline underline-offset-2">Retry</button> : null}
      </div>
    );
  } else if (!total) {
    body = <EmptyState icon={PieIcon} title={emptyText} compact className="min-h-[144px]" />;
  } else if (slices.length === 1) {
    const only = slices[0];
    body = (
      <div className="flex min-h-[144px] flex-col justify-center gap-3" role="img" aria-label={summary}>
        <p className="num text-[28px] font-semibold leading-8 text-ds-text-1">{totalLabel} <span className="text-[14px] font-normal text-ds-text-3">{total === 1 ? unit.replace(/s$/, '') : unit}</span></p>
        <span className="block h-2 w-full rounded-full" style={swatchStyle(only)} aria-hidden />
        <p className="text-[14px] leading-5 text-ds-text-2">
          {total === 1
            ? <>The only {unit.replace(/s$/, '')} is {/^[aeiou]/i.test(only.label) ? 'an' : 'a'} <span className="font-semibold text-ds-text-1">{only.label.toLowerCase().replace(/s$/, '')}</span>.</>
            : <>All {totalLabel} {unit} are <span className="font-semibold text-ds-text-1">{only.label.toLowerCase()}</span>.</>}
        </p>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-5">
        <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }} role="img" aria-label={summary}>
          <PieChart width={SIZE} height={SIZE} aria-hidden>
            <defs><HatchPattern id={patternId} /></defs>
            <Pie
              data={slices}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={INNER}
              outerRadius={OUTER}
              startAngle={90}
              endAngle={-270}
              paddingAngle={2}
              stroke="#FFFFFF"
              strokeWidth={2}
              activeIndex={activeIndex}
              activeShape={ActiveSlice}
              isAnimationActive={!reduce}
              animationBegin={0}
              animationDuration={CHART_MS}
              animationEasing="ease-out"
              onMouseEnter={(_, i) => setActiveKey(slices[i]?.key)}
              onMouseLeave={() => setActiveKey(null)}
              rootTabIndex={-1}
            >
              {slices.map((s, i) => (
                <Cell
                  key={s.key}
                  fill={s.hatch ? `url(#${patternId})` : s.color}
                  stroke={s.hatch ? DS.text3 : '#FFFFFF'}
                  strokeWidth={s.hatch ? 1 : 2}
                  fillOpacity={activeIndex == null || activeIndex === i ? 1 : DIM_OPACITY}
                  style={{ transition: reduce ? 'none' : 'fill-opacity 120ms linear', outline: 'none', cursor: 'default' }}
                />
              ))}
            </Pie>
            <Tooltip
              content={<DonutTooltip showPct={showPct} shares={shares} rowsKeyIndex={keyIndex} />}
              isAnimationActive={false}
              wrapperStyle={{ outline: 'none', zIndex: 10 }}
            />
          </PieChart>
          {/* Centre: total, or the highlighted slice. Instant swap (no motion). */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>
            <span className="num text-[28px] font-semibold leading-8 text-ds-text-1">
              {active ? fmtCount(active.count) : totalLabel}
            </span>
            <span className="max-w-[96px] truncate text-[12px] leading-4 text-ds-text-3">
              {active ? (showPct ? `${active.label} · ${shares[activeIndex]}` : active.label) : unit}
            </span>
          </div>
        </div>
        <ul className="mx-auto w-full min-w-0 max-w-[320px] flex-1 sm:max-w-none" aria-label={`${title} breakdown`}>
          {slices.map((s, i) => {
            const isActive = activeIndex === i;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveKey(s.key)}
                  onMouseLeave={() => setActiveKey(null)}
                  onFocus={() => setActiveKey(s.key)}
                  onBlur={() => setActiveKey(null)}
                  onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.blur(); }}
                  aria-label={`${s.label}: ${fmtCount(s.count)}${showPct && shares[i] ? `, ${shares[i]}` : ''}`}
                  className={`grid h-10 w-full ${showPct ? 'grid-cols-[10px_minmax(0,1fr)_auto_44px]' : 'grid-cols-[10px_minmax(0,1fr)_auto]'} items-center gap-2 rounded-[6px] px-1.5 text-left transition-colors duration-150 sm:h-7 ${isActive ? 'bg-ds-surface-2' : 'hover:bg-ds-surface-2'}`}
                >
                  <span className="h-2.5 w-2.5 rounded-[2px]" style={swatchStyle(s)} aria-hidden />
                  <span className="truncate text-[14px] leading-5 text-ds-text-2" title={s.label}>{s.label}</span>
                  <span className="num text-[14px] font-semibold leading-5 text-ds-text-1">{fmtCount(s.count)}</span>
                  {showPct ? <span className="num text-right text-[14px] leading-5 text-ds-text-3">{shares[i]}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const smallSample = status === 'ready' && total > 0 && !showPct && slices.length > 1;
  return (
    <Card
      className={`flex flex-col p-4 transition-[box-shadow,border-color] duration-200 hover:border-ds-icon-muted hover:shadow-ds-2 ${className}`}
      aria-label={title}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[16px] font-semibold leading-[22px] text-ds-text-1">{title}</h2>
        {period ? <span className="shrink-0 text-[12px] leading-4 text-ds-text-3">{period}</span> : null}
      </div>
      <div className="mt-4 flex-1">{body}</div>
      {status === 'ready' && total > 0 && footnote ? <div className="mt-3 text-[12px] leading-4 text-ds-text-2">{footnote}</div> : null}
      {caption || smallSample || capped ? (
        <p className="mt-3 text-[12px] leading-4 text-ds-text-3">
          {[
            caption,
            smallSample ? `n = ${total}: counts only, no %` : null,
            capped ? 'Lower bound · newest records fetched' : null,
          ].filter(Boolean).join(' · ')}
        </p>
      ) : null}
    </Card>
  );
}
