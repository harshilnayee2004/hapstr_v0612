import LoadError from '@/components/ds/LoadError';
import { useEffect, useMemo, useState } from 'react';
import { useAdminDashboardMode, useAdminFolderStats } from '@/features/admin/hooks/useAdminData';
import { fetchLiveFolderStats } from '@/features/admin/data/liveAdminData';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** GitHub-style intensity: empty → light → dark blue. More folders = darker. */
const INTENSITY = ['#EBEDF0', '#B6D9F5', '#6BB3E8', '#3B9BE8', '#1B6FB5'];

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function formatWhen(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function formatDayLabel(isoDay) {
  const d = new Date(`${isoDay}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDay;
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function intensityLevel(count, max) {
  if (!count) return 0;
  if (!max || max <= 1) return 4;
  const ratio = count / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

function monthKey(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function parseMonthKey(key) {
  const [y, m] = String(key || '').split('-').map(Number);
  return { year: y, monthIndex: m - 1 };
}

function shiftMonth(key, delta) {
  const { year, monthIndex } = parseMonthKey(key);
  const d = new Date(Date.UTC(year, monthIndex + delta, 1));
  return monthKey(d.getUTCFullYear(), d.getUTCMonth());
}

function todayMonthKey() {
  const now = new Date();
  return monthKey(now.getUTCFullYear(), now.getUTCMonth());
}

function buildCountsByDay(folders = [], calendar = []) {
  const map = {};
  for (const d of calendar) {
    if (d?.day) map[d.day] = d.folders || 0;
  }
  // Prefer live folder rows so older months stay accurate beyond the 12-week series.
  const fromFolders = {};
  for (const row of folders) {
    const day = row?.createdAt ? String(row.createdAt).slice(0, 10) : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    fromFolders[day] = (fromFolders[day] || 0) + 1;
  }
  return { ...map, ...fromFolders };
}

/** Per-day rollups used in the hover tooltip. */
function buildDayDetails(folders = []) {
  const map = {};
  for (const row of folders) {
    const day = row?.createdAt ? String(row.createdAt).slice(0, 10) : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const prev = map[day] || { folders: 0, active: 0, photos: 0, tours: 0, places: new Set() };
    prev.folders += 1;
    if (row.active) prev.active += 1;
    prev.photos += row.photoCount || 0;
    if (row.tourStarted) prev.tours += 1;
    if (row.location) prev.places.add(row.location);
    map[day] = prev;
  }
  return map;
}

function DayCell({ cell, max, selected, isToday, details, onSelect }) {
  const [hover, setHover] = useState(false);
  const level = intensityLevel(cell.folders, max);
  const textDark = level >= 3;
  const placeList = details?.places ? [...details.places].slice(0, 2) : [];

  return (
    <div
      className="relative"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <button
        type="button"
        aria-label={`${formatDayLabel(cell.iso)}: ${cell.folders} folder${cell.folders === 1 ? '' : 's'}`}
        onClick={() => onSelect?.(selected ? null : cell.iso)}
        className={`flex h-full min-h-[56px] w-full flex-col items-start justify-between rounded-lg p-2 text-left transition ${
          selected ? 'ring-2 ring-slate-900 ring-offset-1' : 'hover:ring-1 hover:ring-slate-400'
        } ${isToday && !selected ? 'ring-1 ring-[#3B9BE8]' : ''}`}
        style={{ backgroundColor: INTENSITY[level] }}
      >
        <span className={`text-[12px] font-semibold tabular-nums ${textDark ? 'text-white' : 'text-slate-700'}`}>
          {cell.day}
        </span>
        <span
          className={`text-[14px] font-bold tabular-nums ${
            cell.folders ? (textDark ? 'text-white' : 'text-slate-900') : textDark ? 'text-white/50' : 'text-slate-300'
          }`}
        >
          {cell.folders || ''}
        </span>
      </button>

      {hover ? (
        <div
          role="tooltip"
          className={`pointer-events-none absolute left-1/2 z-30 w-max max-w-[220px] -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-left shadow-lg ${
            cell.day <= 7
              ? 'top-full mt-2'
              : 'bottom-full mb-2'
          }`}
        >
          <p className="text-[12px] font-semibold text-white">{formatDayLabel(cell.iso)}</p>
          <p className="mt-0.5 text-[12px] text-slate-200">
            {cell.folders
              ? `${formatNumber(cell.folders)} folder${cell.folders === 1 ? '' : 's'} created`
              : 'No folders created'}
          </p>
          {cell.folders && details ? (
            <p className="mt-1 text-[12px] leading-snug text-slate-300">
              {formatNumber(details.active)} active
              {details.photos ? ` · ${formatNumber(details.photos)} photos` : ''}
              {details.tours ? ` · ${formatNumber(details.tours)} tours` : ''}
              {placeList.length ? ` · ${placeList.join(', ')}` : ''}
            </p>
          ) : null}
          <span
            className={`absolute left-1/2 h-0 w-0 -translate-x-1/2 border-x-[6px] border-x-transparent ${
              cell.day <= 7
                ? 'bottom-full border-b-[6px] border-b-slate-900'
                : 'top-full border-t-[6px] border-t-slate-900'
            }`}
          />
        </div>
      ) : null}
    </div>
  );
}

function Kpi({ label, value, sub, tone = 'default', progress }) {
  return (
    <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-ds-1 sm:p-6">
      <p className="text-[12px] font-medium text-[#475569]">{label}</p>
      <p
        className={`mt-1 text-[28px] font-bold tabular-nums tracking-tight ${
          tone === 'success' ? 'text-emerald-600' : 'text-slate-900'
        }`}
      >
        {value}
      </p>
      {typeof progress === 'number' ? (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      ) : null}
      {sub ? <p className="mt-2 text-[12px] leading-snug text-slate-600">{sub}</p> : null}
    </div>
  );
}

/**
 * Full-month square heat calendar. Darker blue = more folders that day.
 * Header has month + year controls so admins can move between months.
 */
function MonthHeatmapCalendar({ folders = [], calendar = [], onSelectDay, selectedDay }) {
  const byDay = useMemo(() => buildCountsByDay(folders, calendar), [folders, calendar]);
  const dayDetails = useMemo(() => buildDayDetails(folders), [folders]);

  const { minMonth, maxMonth } = useMemo(() => {
    const keys = Object.keys(byDay);
    const today = todayMonthKey();
    if (!keys.length) return { minMonth: today, maxMonth: today };
    const months = keys.map((d) => d.slice(0, 7)).sort();
    return { minMonth: months[0], maxMonth: today > months[months.length - 1] ? today : months[months.length - 1] };
  }, [byDay]);

  const [viewMonth, setViewMonth] = useState(() => todayMonthKey());

  // Keep the visible month inside available bounds when data loads.
  const safeMonth = viewMonth < minMonth ? minMonth : viewMonth > maxMonth ? maxMonth : viewMonth;
  const { year, monthIndex } = parseMonthKey(safeMonth);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(year, monthIndex, 1));
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const startPad = first.getUTCDay();
    const out = [];
    for (let i = 0; i < startPad; i += 1) out.push({ type: 'pad', key: `pad-s-${i}` });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      out.push({ type: 'day', key: iso, day, iso, folders: byDay[iso] || 0 });
    }
    while (out.length % 7 !== 0) out.push({ type: 'pad', key: `pad-e-${out.length}` });
    return out;
  }, [year, monthIndex, byDay]);

  const monthCounts = cells.filter((c) => c.type === 'day').map((c) => c.folders);
  const max = Math.max(0, ...monthCounts);
  const monthTotal = monthCounts.reduce((s, n) => s + n, 0);
  const canPrev = safeMonth > minMonth;
  const canNext = safeMonth < maxMonth;
  const years = useMemo(() => {
    const minY = Number(minMonth.slice(0, 4));
    const maxY = Number(maxMonth.slice(0, 4));
    const list = [];
    for (let y = minY; y <= maxY; y += 1) list.push(y);
    return list;
  }, [minMonth, maxMonth]);

  function goMonth(delta) {
    const next = shiftMonth(safeMonth, delta);
    if (next < minMonth || next > maxMonth) return;
    setViewMonth(next);
    if (selectedDay && !selectedDay.startsWith(next)) onSelectDay?.(null);
  }

  function setMonthSelect(monthIdx) {
    const next = monthKey(year, Number(monthIdx));
    const clamped = next < minMonth ? minMonth : next > maxMonth ? maxMonth : next;
    setViewMonth(clamped);
    if (selectedDay && !selectedDay.startsWith(clamped)) onSelectDay?.(null);
  }

  function setYearSelect(y) {
    const next = monthKey(Number(y), monthIndex);
    const clamped = next < minMonth ? minMonth : next > maxMonth ? maxMonth : next;
    setViewMonth(clamped);
    if (selectedDay && !selectedDay.startsWith(clamped)) onSelectDay?.(null);
  }

  return (
    <div className="flex h-full min-h-[420px] flex-col">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-slate-900">Folders created</p>
          <p className="text-[12px] text-slate-600">Darker blue means more folders that day · click a square to filter</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              aria-label="Previous month"
              disabled={!canPrev}
              onClick={() => goMonth(-1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
            >
              ‹
            </button>
            <select
              aria-label="Month"
              value={monthIndex}
              onChange={(e) => setMonthSelect(e.target.value)}
              className="h-8 rounded-lg border-0 bg-transparent px-1.5 text-[14px] font-semibold text-slate-900 focus:outline-none focus:ring-0"
            >
              {MONTHS_FULL.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setYearSelect(e.target.value)}
              className="h-8 rounded-lg border-0 bg-transparent px-1.5 text-[14px] font-semibold text-slate-900 focus:outline-none focus:ring-0"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="Next month"
              disabled={!canNext}
              onClick={() => goMonth(1)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
            >
              ›
            </button>
          </div>
          <div className="flex items-center gap-1 text-[12px] text-slate-500">
            <span>Less</span>
            {INTENSITY.map((c) => (
              <span key={c} className="inline-block h-3 w-3 rounded-[3px]" style={{ backgroundColor: c }} />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[12px] font-semibold uppercase tracking-wide text-slate-500">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="mt-1 grid flex-1 grid-cols-7 grid-rows-6 gap-1.5 overflow-visible">
        {cells.map((cell) => {
          if (cell.type === 'pad') {
            return <div key={cell.key} className="rounded-lg bg-slate-50/60" />;
          }
          return (
            <DayCell
              key={cell.key}
              cell={cell}
              max={max}
              selected={selectedDay === cell.iso}
              isToday={cell.iso === new Date().toISOString().slice(0, 10)}
              details={dayDetails[cell.iso]}
              onSelect={onSelectDay}
            />
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[12px] text-slate-600">
        <p>
          <span className="font-semibold text-slate-900">{formatNumber(monthTotal)}</span> folder
          {monthTotal === 1 ? '' : 's'} in {MONTHS_FULL[monthIndex]} {year}
        </p>
        {selectedDay ? (
          <p>
            Selected <span className="font-semibold text-slate-900">{formatDayLabel(selectedDay)}</span>
            {' · '}
            {formatNumber(byDay[selectedDay] || 0)} that day
            <button
              type="button"
              onClick={() => onSelectDay?.(null)}
              className="ml-2 font-semibold text-[#1B6FB5] hover:underline"
            >
              Clear
            </button>
          </p>
        ) : (
          <p>Click a day to filter the table below</p>
        )}
      </div>
    </div>
  );
}

/** Drop broken / tiny / blank tiles instead of leaving white squares. */
function FolderThumb({ url, className, onInvalid }) {
  const [gone, setGone] = useState(false);
  if (!url || gone) return null;

  const markInvalid = () => {
    setGone(true);
    onInvalid?.(url);
  };

  return (
    <img
      src={url}
      alt=""
      className={className}
      loading="lazy"
      onError={markInvalid}
      onLoad={(e) => {
        const img = e.currentTarget;
        // Reject 1×1 / empty placeholders that load without error.
        if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth < 16 || img.naturalHeight < 16) {
          markInvalid();
        }
      }}
    />
  );
}

function TablePhotoThumbs({ urls = [], photoCount = 0 }) {
  const [invalid, setInvalid] = useState(() => new Set());
  const visible = urls.filter((u) => u && !invalid.has(u));
  if (!visible.length) {
    return <span className="tabular-nums text-slate-600">{formatNumber(photoCount)}</span>;
  }
  return (
    <div className="flex items-center gap-1">
      {visible.map((url) => (
        <span key={url} className="inline-block h-8 w-8 overflow-hidden rounded bg-slate-100 ring-1 ring-slate-200">
          <FolderThumb
            url={url}
            className="h-8 w-8 object-cover"
            onInvalid={(bad) => setInvalid((prev) => new Set(prev).add(bad))}
          />
        </span>
      ))}
      {photoCount > visible.length ? (
        <span className="pl-1 text-[12px] font-semibold text-slate-500">
          +{photoCount - visible.length}
        </span>
      ) : null}
    </div>
  );
}

function PicturesTaken({ urls = [], totalCount = 0 }) {
  const [invalid, setInvalid] = useState(() => new Set());
  const visible = urls.filter((u) => u && !invalid.has(u));

  if (!urls.length) {
    if (!totalCount) return null;
    return (
      <p className="mt-4 text-[12px] text-slate-600">
        {formatNumber(totalCount)} photos on file (thumbnails unavailable).
      </p>
    );
  }

  if (visible.length === 0) {
    return (
      <p className="mt-4 text-[12px] text-slate-600">
        {formatNumber(totalCount || urls.length)} photos on file (thumbnails unavailable).
      </p>
    );
  }

  return (
    <div className="mt-4">
      <p className="text-[12px] font-semibold text-slate-700">Pictures taken</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {visible.map((url) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="aspect-square overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200"
          >
            <FolderThumb
              url={url}
              className="h-full w-full object-cover"
              onInvalid={(bad) => setInvalid((prev) => new Set(prev).add(bad))}
            />
          </a>
        ))}
      </div>
      {totalCount > visible.length ? (
        <p className="mt-1.5 text-[12px] text-slate-500">
          Showing {visible.length} of {formatNumber(totalCount)}
        </p>
      ) : null}
    </div>
  );
}

function FolderDetail({ row, onClose }) {
  const events = row
    ? [
        { label: 'Folder created', at: row.createdAt },
        { label: 'Tour started', at: row.tourStartedAt },
        { label: 'Last photo added', at: row.lastPhotoAt },
        { label: 'Last message sent', at: row.lastMessageAt },
      ]
        .filter((e) => e.at)
        .sort((a, b) => new Date(a.at) - new Date(b.at))
    : [];
  const thumbs = Array.isArray(row?.photoThumbUrls) ? row.photoThumbUrls.filter(Boolean) : [];

  return (
    <Dialog open={Boolean(row)} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent className="max-w-lg">
        {row ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-left text-lg">{row.title}</DialogTitle>
              <DialogDescription className="text-left">
                {row.location ? <span>{row.location}</span> : <span>No place on file</span>}
                {row.accountId ? (
                  <span className="mt-1 block font-mono text-[12px] text-slate-500">Account {row.accountId}</span>
                ) : null}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-2 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[12px] text-slate-600">Photos</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">{formatNumber(row.photoCount)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[12px] text-slate-600">Messages</p>
                <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">{formatNumber(row.messageCount)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[12px] text-slate-600">Tour</p>
                <p className={`mt-0.5 text-sm font-bold ${row.tourStarted ? 'text-emerald-600' : 'text-slate-500'}`}>
                  {row.tourStarted ? 'Started' : 'Not started'}
                </p>
              </div>
            </div>

            <PicturesTaken urls={thumbs} totalCount={row.photoCount || 0} />

            <div className="mt-4">
              <p className="text-[12px] font-semibold text-slate-700">Timeline</p>
              <ol className="mt-2 space-y-3 border-l border-slate-200 pl-4">
                {events.map((e) => (
                  <li key={e.label} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#3B9BE8] ring-4 ring-white" />
                    <p className="text-[14px] font-medium text-slate-900">{e.label}</p>
                    <p className="text-[12px] text-slate-600">{formatWhen(e.at)}</p>
                  </li>
                ))}
              </ol>
              {events.length <= 1 ? (
                <p className="mt-2 text-[12px] text-slate-600">Nothing has happened in this folder since it was created.</p>
              ) : null}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ActivityPills({ row }) {
  if (!row.active && !row.tourStarted) {
    return (
      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-300">
        Quiet
      </span>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {row.photoCount ? (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-medium text-slate-700">
          {formatNumber(row.photoCount)} {row.photoCount === 1 ? 'photo' : 'photos'}
        </span>
      ) : null}
      {row.messageCount ? (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-medium text-slate-700">
          {formatNumber(row.messageCount)} {row.messageCount === 1 ? 'message' : 'messages'}
        </span>
      ) : null}
      {row.tourStarted ? (
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-semibold text-emerald-700">Tour</span>
      ) : null}
    </div>
  );
}

const FILTER_CHIPS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'quiet', label: 'Quiet' },
  { id: 'tour', label: 'Tour started' },
  { id: 'address', label: 'Has address' },
];

const TIME_CHIPS = [
  { id: 'all', label: 'Any time' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
];

export default function AdminFolderStatsCard({ showHeading = true }) {
  const { isProduction } = useAdminDashboardMode();
  const { data, isLoading, isFetching, isError, error } = useAdminFolderStats();
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [activity, setActivity] = useState('all');
  const [time, setTime] = useState('all');
  const [location, setLocation] = useState('all');
  const [selectedDay, setSelectedDay] = useState(null);
  const [thumbOverrides, setThumbOverrides] = useState({});

  const allFolders = useMemo(() => {
    const rows = data?.folders || data?.recent || [];
    if (!Object.keys(thumbOverrides).length) return rows;
    return rows.map((row) => {
      const thumbs = thumbOverrides[String(row.id)];
      return thumbs?.length ? { ...row, photoThumbUrls: thumbs } : row;
    });
  }, [data?.folders, data?.recent, thumbOverrides]);
  const totals = data?.totals || {};
  const calendar = data?.calendar || [];
  const locations = data?.locations || [];
  const status = data?.liveStatus;

  // Lazy-sign thumbs for the first visible rows after totals paint (keeps hard refresh <2s).
  useEffect(() => {
    if (!isProduction || !data?.totals) return;
    const rows = data?.folders || data?.recent || [];
    const needSign = rows
      .slice(0, 16)
      .filter((row) => row?.id && !(row.photoThumbUrls || []).some((u) => /^https?:\/\//i.test(u)))
      .map((row) => String(row.id));
    if (!needSign.length) return;
    let cancelled = false;
    (async () => {
      const t0 = performance.now();
      const extra = await fetchLiveFolderStats({ albumIds: needSign, includeThumbs: true });
      if (cancelled || extra?.liveStatus !== 'live') return;
      const next = {};
      for (const row of [...(extra.folders || []), ...(extra.recent || [])]) {
        if (row?.id && row.photoThumbUrls?.length) next[String(row.id)] = row.photoThumbUrls;
      }
      if (Object.keys(next).length) setThumbOverrides((prev) => ({ ...prev, ...next }));
      console.info('[admin] folder thumbs lazy', { ms: Math.round(performance.now() - t0), count: Object.keys(next).length });
    })();
    return () => { cancelled = true; };
  }, [isProduction, data?.generatedAt, data?.totals, data?.folders, data?.recent]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const q = query.trim().toLowerCase();
    return allFolders.filter((row) => {
      if (selectedDay) {
        const day = row.createdAt ? String(row.createdAt).slice(0, 10) : '';
        if (day !== selectedDay) return false;
      }
      if (activity === 'active' && !row.active) return false;
      if (activity === 'quiet' && row.active) return false;
      if (activity === 'tour' && !row.tourStarted) return false;
      if (activity === 'address' && !row.location) return false;
      if (location !== 'all') {
        if (location === 'No address' && row.location) return false;
        if (location !== 'No address' && row.location !== location) return false;
      }
      if (time === '7d') {
        const t = Date.parse(row.createdAt || '');
        if (!t || now - t > 7 * 86400000) return false;
      }
      if (time === '30d') {
        const t = Date.parse(row.createdAt || '');
        if (!t || now - t > 30 * 86400000) return false;
      }
      if (q) {
        const hay = `${row.title || ''} ${row.location || ''} ${row.accountId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allFolders, selectedDay, activity, location, time, query]);

  const placeChips = locations.slice(0, 8);

  const heading = (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      {/* Daisy: no "FOLDERS" eyebrow + second title when the page header already says Folders. */}
      {showHeading ? (
        <div>
          <h2 className="text-[20px] font-bold leading-7 tracking-tight text-slate-900">Folder creation and engagement</h2>
          <p className="mt-1 text-[14px] leading-5 text-slate-600">
            See when folders are created, where they are, and which ones people used.
          </p>
        </div>
      ) : <span />}
      {data?.generatedAt ? (
        <p className="text-[12px] text-slate-500">
          Updated {formatWhen(data.generatedAt)}
          {isFetching ? ' · refreshing…' : ''}
        </p>
      ) : isFetching ? (
        <p className="text-[12px] text-slate-500">Refreshing…</p>
      ) : null}
    </div>
  );

  if (!isProduction) {
    return (
      <>
        {heading}
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-[14px] text-slate-500">
          Folder stats load on the live admin dashboard.
        </div>
      </>
    );
  }

  // Only full-page skeleton when we have nothing cached / placeholder yet.
  const hasCachedTotals = Boolean(data?.totals && typeof data.totals.folders === 'number');
  if (isLoading && !hasCachedTotals) {
    return (
      <>
        {heading}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy="true" aria-label="Loading folders">
          {[0, 1, 2, 3].map((i) => <div key={i} className="ds-skel h-28 rounded-[12px]" />)}
        </div>
        <div className="ds-skel mt-4 h-72 rounded-[12px]" />
      </>
    );
  }

  if (isError) {
    return (
      <>
        {heading}
        <LoadError title="Couldn't load folder stats" body={error?.message ? `${error.message}. Your folders are safe.` : undefined} onRetry={() => window.location.reload()} />
      </>
    );
  }

  return (
    <>
      {heading}

      {status === 'not_deployed' ? (
        <div role="status" className="mb-4 rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[14px] text-[#92400E]">
          Folder stats aren&apos;t available yet — the stats function hasn&apos;t been deployed.
        </div>
      ) : null}
      {status === 'forbidden' || status === 'error' ? (
        <div role="alert" className="mb-4 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B] flex items-center justify-between gap-3">
          <span>Couldn&apos;t load folders. Numbers below may be out of date.</span>
          <button
            type="button"
            className="adm-btn adm-btn-sm adm-press shrink-0"
            onClick={() => {
              console.warn('[admin] folderStats', data?.liveStatus, data?.error);
              window.location.reload();
            }}
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label="Folders created"
          value={formatNumber(totals.folders)}
          sub={`${formatNumber(totals.created24h)} in the last 24 hours`}
        />
        <Kpi
          label="Created last 7 days"
          value={formatNumber(totals.created7d)}
          sub={`${formatNumber(totals.created30d)} in the last 30 days`}
        />
        <Kpi
          label="Active folders"
          value={formatNumber(totals.activeFolders)}
          sub={`Folders with a photo or message (${totals.activeRate || 0}% of all)`}
          tone={totals.activeFolders > 0 ? 'success' : 'default'}
          progress={totals.activeRate || 0}
        />
        <Kpi
          label="With an address"
          value={formatNumber(totals.withLocation || 0)}
          sub={`${formatNumber(totals.toursStarted)} tours started · ${formatNumber(totals.photos)} photos`}
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 lg:col-span-3">
          <MonthHeatmapCalendar
            folders={allFolders}
            calendar={calendar}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
          />
        </div>

        <div className="flex min-h-[420px] flex-col rounded-2xl border border-slate-200/80 bg-white p-4 lg:col-span-2">
          <p className="text-[14px] font-semibold text-slate-900">Places</p>
          <p className="mt-0.5 text-[12px] text-slate-600">
            From the address in the folder name. {formatNumber(totals.withLocation || 0)} of{' '}
            {formatNumber(totals.folders)} folders have one.
          </p>
          {placeChips.length === 0 ? (
            <p className="mt-6 flex-1 text-center text-[14px] text-slate-500">No places yet.</p>
          ) : (
            <ul className="mt-3 flex-1 divide-y divide-slate-100 overflow-auto">
              {placeChips.map((place) => {
                const active = location === place.name;
                const share = totals.folders
                  ? Math.round((place.folders / totals.folders) * 100)
                  : 0;
                return (
                  <li key={place.name}>
                    <button
                      type="button"
                      onClick={() => setLocation(active ? 'all' : place.name)}
                      className={`flex w-full items-center justify-between gap-2 px-1 py-2.5 text-left transition hover:bg-slate-50 ${
                        active ? 'bg-blue-50/70' : ''
                      }`}
                    >
                      <span className="min-w-0 truncate text-[14px] font-medium text-slate-900">{place.name}</span>
                      <span className="shrink-0 text-[12px] tabular-nums text-slate-600">
                        {formatNumber(place.folders)} · {share}%
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <div className="space-y-3 border-b border-slate-100 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[14px] font-semibold text-slate-900">All folders</p>
              <p className="text-[12px] text-slate-600">
                Showing {formatNumber(filtered.length)} of {formatNumber(allFolders.length)}
              </p>
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or place…"
              className="h-9 w-full max-w-xs rounded-lg border border-slate-200 bg-white px-3 text-[14px] text-slate-800 placeholder:text-slate-400 focus:border-[#3B9BE8] focus:outline-none focus:ring-2 focus:ring-[#3B9BE8]/20"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILTER_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setActivity(chip.id)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                  activity === chip.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
            <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:inline-block" />
            {TIME_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setTime(chip.id)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                  time === chip.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
            {location !== 'all' ? (
              <button
                type="button"
                onClick={() => setLocation('all')}
                className="rounded-full bg-[#3B9BE8]/15 px-3 py-1.5 text-[12px] font-semibold text-[#1B6FB5]"
              >
                Place: {location} ×
              </button>
            ) : null}
            {selectedDay || query || activity !== 'all' || time !== 'all' || location !== 'all' ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActivity('all');
                  setTime('all');
                  setLocation('all');
                  setSelectedDay(null);
                }}
                className="rounded-full px-3 py-1.5 text-[12px] font-semibold text-slate-500 hover:bg-slate-100"
              >
                Reset filters
              </button>
            ) : null}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-[14px] text-slate-600">
            No folders match these filters.
          </p>
        ) : (
          <>
          <div className="md:hidden max-h-[560px] divide-y divide-slate-100 overflow-auto" data-testid="admin-folders-cards">
            {filtered.map((row) => {
              const thumbs = Array.isArray(row.photoThumbUrls) ? row.photoThumbUrls.filter(Boolean).slice(0, 3) : [];
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setSelected(row)}
                  className="block w-full min-h-[44px] px-4 py-3 text-left transition-colors hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 break-words">{row.title}</p>
                      <p className="text-[12px] text-slate-600">{formatWhen(row.createdAt || row.lastActivityAt)}</p>
                    </div>
                    <div className="shrink-0">
                      {thumbs.length > 0 ? (
                        <TablePhotoThumbs urls={thumbs} photoCount={row.photoCount} />
                      ) : (
                        <span className="text-[12px] tabular-nums text-slate-600">{formatNumber(row.photoCount)} photos</span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-[12px] text-slate-600 break-words">
                    {row.location || 'No place'} · {formatNumber(row.listingCount || 0)} {Number(row.listingCount || 0) === 1 ? 'listing' : 'listings'}
                  </p>
                  <p className="text-[12px] text-slate-600 break-all">
                    {row.owner || '—'}{row.accountId ? <span className="font-mono"> · {row.accountId}</span> : null}
                  </p>
                </button>
              );
            })}
          </div>
          <div className="hidden md:block max-h-[480px] overflow-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[12px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Photos</th>
                  <th className="px-4 py-2.5 font-semibold">Place</th>
                  <th className="px-4 py-2.5 font-semibold">Account ID</th>
                  <th className="px-4 py-2.5 font-semibold">Owner</th>
                  <th className="px-4 py-2.5 font-semibold">Listings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => {
                  const thumbs = Array.isArray(row.photoThumbUrls) ? row.photoThumbUrls.filter(Boolean).slice(0, 3) : [];
                  return (
                  <tr
                    key={row.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelected(row)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(row);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      <div className="font-medium text-slate-900 underline-offset-2 hover:underline">{row.title}</div>
                      <div className="text-[12px]">{formatWhen(row.createdAt || row.lastActivityAt)}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      {thumbs.length > 0 ? (
                        <TablePhotoThumbs urls={thumbs} photoCount={row.photoCount} />
                      ) : (
                        <span className="tabular-nums text-slate-600">{formatNumber(row.photoCount)}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{row.location || '—'}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-mono text-[12px] text-slate-600" title={row.accountId || ''}>
                        {row.accountId || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 truncate max-w-[140px]" title={row.owner || ''}>
                      {row.owner || '—'}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-600">
                      {formatNumber(row.listingCount || 0)}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      <p className="mt-3 text-[12px] text-slate-500">
        Includes test folders. Up to 500 newest. Place comes from the linked listing address when available
        (otherwise from the folder name). Account IDs are assigned for unsigned owners. Click a folder for
        pictures and timeline.
      </p>

      <FolderDetail row={selected} onClose={() => setSelected(null)} />
    </>
  );
}
