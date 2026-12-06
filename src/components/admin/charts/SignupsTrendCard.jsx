/**
 * Signups per day — stacked bars (Buyers / Realtors / Other roles). Presentation only.
 *
 * Props
 *  series    { signups:number[], buyers:number[], realtors:number[] } per local day, oldest first,
 *            ending today (from useAdminDashboardDuration). null → unavailable.
 *  status    'loading' | 'error' | 'ready' | 'unavailable' (All time has no daily series)
 *  rangeKey  current range value (crossfade key)
 *  onPickRange(value)  used by the All-time hint
 *
 * Counts are small integers, so bars (not lines). 90-day series are summed into weeks for
 * legibility (same numbers, grouped). Today's bar is lighter AND labelled "so far" in the
 * tooltip and in the sr-only table, so meaning is never colour-only.
 */
import { useId, useMemo } from 'react';
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea } from 'recharts';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import { Card, EmptyState, Skeleton } from '@/components/ds';
import { CHART_MS, DS, EASE_OUT, ROLE_SLICES, fmtCount, swatchStyle } from './chartTheme';
import HatchPattern from './HatchPattern';

const DAY = 24 * 60 * 60 * 1000;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDay = (d) => `${d.getDate()} ${MON[d.getMonth()]}`;
const fmtWeekday = (d) => d.toLocaleDateString('en-GB', { weekday: 'short' });
const fmtLong = (d) => `${fmtWeekday(d)} ${fmtDay(d)}`;

function buildRows(series, now = new Date()) {
  const n = series?.signups?.length || 0;
  if (!n) return { rows: [], weekly: false, hasOther: false };
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daily = series.signups.map((total, i) => {
    const date = new Date(today.getTime() - (n - 1 - i) * DAY);
    const buyers = series.buyers?.[i] || 0;
    const realtors = series.realtors?.[i] || 0;
    return { date, buyers, realtors, other: Math.max(0, (total || 0) - buyers - realtors), total: total || 0, current: i === n - 1 };
  });
  let rows = daily;
  let weekly = false;
  if (n > 31) {
    // Group into 7-day buckets ending today (the oldest bucket may be shorter).
    weekly = true;
    rows = [];
    for (let end = n; end > 0; end -= 7) {
      const chunk = daily.slice(Math.max(0, end - 7), end);
      rows.unshift({
        date: chunk[0].date,
        endDate: chunk[chunk.length - 1].date,
        days: chunk.length,
        buyers: chunk.reduce((s, r) => s + r.buyers, 0),
        realtors: chunk.reduce((s, r) => s + r.realtors, 0),
        other: chunk.reduce((s, r) => s + r.other, 0),
        total: chunk.reduce((s, r) => s + r.total, 0),
        current: end === n,
      });
    }
  }
  rows = rows.map((r, i) => ({
    ...r,
    i,
    tick: weekly ? fmtDay(r.date) : n <= 7 ? (r.current ? 'Today' : fmtWeekday(r.date)) : fmtDay(r.date),
    long: weekly
      ? `${fmtDay(r.date)} – ${r.current ? 'today' : fmtDay(r.endDate)}${r.days < 7 ? ` (${r.days} days)` : ''}`
      : `${fmtLong(r.date)}${r.current ? ' · today' : ''}`,
  }));
  return { rows, weekly, hasOther: rows.some((r) => r.other > 0) };
}

/** 0, mid, top — integers only. */
function niceTicks(max) {
  if (max <= 0) return [0, 1];
  if (max <= 3) return Array.from({ length: max + 1 }, (_, i) => i);
  const step = Math.ceil(max / 2);
  return [0, step, step * 2];
}

function TrendTooltip({ active, payload, hasOther, weekly }) {
  if (!active || !payload?.length) return null;
  const r = payload[0]?.payload;
  if (!r) return null;
  const items = [
    ['buyers', ROLE_SLICES.buyers, r.buyers],
    ['realtors', ROLE_SLICES.realtors, r.realtors],
    ...(hasOther ? [['other', ROLE_SLICES.other, r.other]] : []),
  ];
  return (
    <div className="min-w-[156px] rounded-[8px] border border-ds-border bg-ds-surface px-3 py-2 text-[12px] leading-4 text-ds-text-1 shadow-ds-2">
      <p className="mb-1.5 font-semibold">{r.long}{r.current ? <span className="font-normal text-ds-text-3"> · so far</span> : null}</p>
      {items.map(([k, s, v]) => (
        <p key={k} className="flex items-center gap-2 py-0.5">
          <span className="h-2 w-2 rounded-[2px]" style={swatchStyle(s)} aria-hidden />
          <span className="text-ds-text-2">{s.label}</span>
          <span className="num ml-auto font-semibold">{fmtCount(v)}</span>
        </p>
      ))}
      <p className="mt-1 flex border-t border-ds-divider pt-1">
        <span className="text-ds-text-2">{weekly ? 'Week total' : 'Total'}</span>
        <span className="num ml-auto font-semibold">{fmtCount(r.total)}</span>
      </p>
    </div>
  );
}

export function TrendSkeleton() {
  const h = [38, 62, 24, 80, 46, 30, 56];
  return (
    <div className="flex h-full items-end gap-[3%] px-8 pb-6" aria-hidden>
      {h.map((v, i) => <Skeleton key={i} className="flex-1 !rounded-[3px]" style={{ height: `${v}%` }} />)}
    </div>
  );
}

export default function SignupsTrendCard({ series, status = 'ready', title = 'Signups per day', periodLabel, rangeKey, onPickRange, className = '' }) {
  const reduce = useReducedMotion();
  const patternId = `hatch-${useId().replace(/[:]/g, '')}`;
  const { rows, weekly, hasOther } = useMemo(() => buildRows(series), [series]);
  const max = rows.reduce((m, r) => Math.max(m, r.total), 0);
  const ticks = niceTicks(max);
  const sum = rows.reduce((s, r) => s + r.total, 0);
  const peak = rows.reduce((best, r) => (r.total > (best?.total ?? -1) ? r : best), null);
  const heading = weekly ? 'Signups per week' : title;
  const summary = `${heading}, ${String(periodLabel || '').toLowerCase()}: ${fmtCount(sum)} total`
    + (peak && peak.total ? `, peak ${fmtCount(peak.total)} on ${peak.long}` : '') + '.';

  // Top-of-stack rounding only (3px), so stacked joins stay flat.
  const topKey = (r) => (r.other > 0 ? 'other' : r.realtors > 0 ? 'realtors' : 'buyers');
  const radius = (r, key) => (topKey(r) === key ? [3, 3, 0, 0] : [0, 0, 0, 0]);
  const barAnim = { isAnimationActive: !reduce, animationBegin: 0, animationDuration: CHART_MS, animationEasing: 'ease-out' };

  let body;
  if (status === 'loading') body = <TrendSkeleton />;
  else if (status === 'error') {
    body = (
      <div className="flex h-full flex-col items-center justify-center gap-2" role="status">
        <AlertTriangle className="h-5 w-5 text-ds-error" aria-hidden />
        <p className="text-[13px] text-ds-text-1">Couldn’t load signups for this range.</p>
      </div>
    );
  } else if (status === 'unavailable') {
    body = (
      <EmptyState
        icon={BarChart3}
        title="No daily trend for All time"
        description="Signups per day are recorded for shorter ranges. Pick one to see the trend."
        compact
        className="h-full"
        action={onPickRange ? (
          <div className="flex gap-2">
            {[['week', '7d'], ['month', '30d'], ['quarter', '90d']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => onPickRange(v)} className="h-8 rounded-[8px] border border-ds-border bg-ds-surface px-3 text-[13px] font-medium text-ds-text-1 transition-colors hover:bg-ds-surface-2">{l}</button>
            ))}
          </div>
        ) : null}
      />
    );
  } else if (!sum) {
    body = <EmptyState icon={BarChart3} title={`No signups ${periodLabel ? periodLabel.toLowerCase().replace(/^last/, 'in the last') : 'yet'}`} description="New buyer and realtor accounts will show up here by day." compact className="h-full" />;
  } else {
    body = (
      <figure className="h-full" role="img" aria-label={summary}>
        <div className="h-full" aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barCategoryGap="25%">
              <defs><HatchPattern id={patternId} /></defs>
              <CartesianGrid vertical={false} stroke={DS.divider} />
              {/* Current (incomplete) day/week: dashed outline + "so far" in tooltip/table — not colour-only. */}
              {rows.length ? <ReferenceArea x1={rows[rows.length - 1].tick} x2={rows[rows.length - 1].tick} fill="none" stroke={DS.iconMuted} strokeDasharray="3 3" ifOverflow="extendDomain" /> : null}
              <XAxis
                dataKey="tick"
                axisLine={false}
                tickLine={false}
                interval={rows.length <= 14 ? 0 : 'preserveStartEnd'}
                minTickGap={18}
                tick={{ fontSize: 11, fill: DS.text3 }}
                tickMargin={8}
              />
              <YAxis
                allowDecimals={false}
                ticks={ticks}
                domain={[0, ticks[ticks.length - 1]]}
                axisLine={false}
                tickLine={false}
                width={32}
                tick={{ fontSize: 11, fill: DS.text3 }}
              />
              <Tooltip
                cursor={{ fill: DS.surface2 }}
                content={<TrendTooltip hasOther={hasOther} weekly={weekly} />}
                isAnimationActive={false}
                wrapperStyle={{ outline: 'none' }}
              />
              <Bar dataKey="buyers" stackId="s" fill={ROLE_SLICES.buyers.color} maxBarSize={28} {...barAnim}>
                {rows.map((r) => <Cell key={r.i} radius={radius(r, 'buyers')} />)}
              </Bar>
              <Bar dataKey="realtors" stackId="s" fill={ROLE_SLICES.realtors.color} maxBarSize={28} {...barAnim}>
                {rows.map((r) => <Cell key={r.i} radius={radius(r, 'realtors')} />)}
              </Bar>
              {hasOther ? (
                <Bar dataKey="other" stackId="s" fill={`url(#${patternId})`} maxBarSize={28} {...barAnim}>
                  {rows.map((r) => <Cell key={r.i} radius={radius(r, 'other')} />)}
                </Bar>
              ) : null}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="sr-only">
          <caption>{heading}</caption>
          <thead><tr><th>{weekly ? 'Week' : 'Day'}</th><th>Buyers</th><th>Realtors</th>{hasOther ? <th>Other roles</th> : null}<th>Total</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.i}><td>{r.long}{r.current ? ' (so far)' : ''}</td><td>{r.buyers}</td><td>{r.realtors}</td>{hasOther ? <td>{r.other}</td> : null}<td>{r.total}</td></tr>
            ))}
          </tbody>
        </table>
      </figure>
    );
  }

  const showLegend = status === 'ready' && sum > 0;
  return (
    <Card className={`flex flex-col p-4 transition-[box-shadow,border-color] duration-200 hover:border-ds-icon-muted hover:shadow-ds-2 ${className}`} aria-label={heading}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-[15px] font-semibold leading-[22px] text-ds-text-1">{heading}</h2>
        <div className="flex items-center gap-3 text-[12px] leading-4 text-ds-text-3">
          {showLegend ? (
            <span className="flex items-center gap-3" aria-hidden>
              {[ROLE_SLICES.buyers, ROLE_SLICES.realtors, ...(hasOther ? [ROLE_SLICES.other] : [])].map((s) => (
                <span key={s.label} className="flex items-center gap-1.5 text-ds-text-2">
                  <span className="h-2.5 w-2.5 rounded-[2px]" style={swatchStyle(s)} />{s.label}
                </span>
              ))}
            </span>
          ) : null}
          {periodLabel ? <span>{status === 'unavailable' ? 'All time' : periodLabel}</span> : null}
        </div>
      </div>
      <div className="relative mt-3 h-[184px] lg:h-[216px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${rangeKey}-${status}`}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.12 : 0.16, ease: EASE_OUT }}
          >
            {body}
          </motion.div>
        </AnimatePresence>
      </div>
      <p className={`mt-3 text-[12px] leading-4 text-ds-text-3 ${status === 'ready' ? '' : 'invisible'}`}>
        {weekly ? 'Weekly totals of daily signups' : 'By signup day'} · internal excluded{showLegend ? ` · dashed = ${weekly ? 'this week' : 'today'} so far` : ''}
      </p>
    </Card>
  );
}
