import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ExternalLink, Globe2, Loader2, MapPin } from 'lucide-react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { AdminEmptyState, AdminSkeletonCards } from '@/features/admin/components/AdminPrimitives';
import { buildGeoMapPoints, resolveGeoCoords } from '@/features/admin/data/geoCoordinates';
import 'leaflet/dist/leaflet.css';

const CHART_COLORS = ['#0f172a', '#334155', '#475569', '#64748b', '#94a3b8', '#cbd5e1', '#1e293b', '#0369a1'];
const DAY_OPTIONS = [
  { value: 7, label: '7d' },
  { value: 14, label: '14d' },
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
];

function flagEmoji(code) {
  const cc = String(code || '')
    .trim()
    .toUpperCase();
  if (cc.length !== 2 || !/^[A-Z]{2}$/.test(cc)) return null;
  return String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0)));
}

function metricValue(row, metric) {
  return Number(metric === 'events' ? row.events : row.users ?? row.count) || 0;
}

function formatWhen(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return String(iso).slice(0, 16);
  }
}

function placeLabel(row) {
  const city = row.city && row.city !== 'Unknown' ? row.city : null;
  const region = row.region && row.region !== 'Unknown' ? row.region : null;
  const country = row.country && row.country !== 'Unknown' ? row.country : null;
  if (city && region) return `${city}, ${region}`;
  if (city && country) return `${city}, ${country}`;
  return [city, region, country].filter(Boolean).join(', ') || 'Unknown';
}

function shortLabel(name, max = 18) {
  const text = String(name || '');
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function MapViewportSync({ active, points }) {
  const map = useMap();
  useEffect(() => {
    if (!active) return undefined;
    const fit = () => {
      map.invalidateSize({ animate: false });
      if (!points?.length) return;
      if (points.length === 1) {
        map.setView([points[0].lat, points[0].lng], 4);
        return;
      }
      const lats = points.map((p) => p.lat);
      const lngs = points.map((p) => p.lng);
      map.fitBounds(
        [
          [Math.min(...lats), Math.min(...lngs)],
          [Math.max(...lats), Math.max(...lngs)],
        ],
        { padding: [24, 24], maxZoom: 4 },
      );
    };
    fit();
    const raf = window.requestAnimationFrame(fit);
    const t = window.setTimeout(fit, 150);
    window.addEventListener('resize', fit);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener('resize', fit);
    };
  }, [active, map, points]);
  return null;
}

/** Soft size scale — country blobs larger, city pins tighter. */
function radiusForMetric(value, maxValue, mode = 'city') {
  const ratio = Math.sqrt(Math.max(value, 1) / Math.max(maxValue, 1));
  if (mode === 'country') return Math.max(14, Math.min(42, 14 + ratio * 28));
  return Math.max(5, Math.min(16, 5 + ratio * 11));
}

function markerFill(value, maxValue) {
  const t = Math.max(value, 1) / Math.max(maxValue, 1);
  if (t > 0.55) return '#1d4ed8';
  if (t > 0.25) return '#2563eb';
  if (t > 0.1) return '#3b82f6';
  return '#93c5fd';
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload || {};
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="font-semibold text-slate-900">{row.fullName || row.name || label}</p>
      <p className="tabular-nums text-slate-600">
        {Number(row.users || payload[0]?.value || 0).toLocaleString()} people
        {row.events ? ` · ${Number(row.events).toLocaleString()} pageviews` : ''}
      </p>
    </div>
  );
}

function cellText(value) {
  const text = String(value ?? '').trim();
  if (!text || /^unknown$/i.test(text)) return 'Unknown';
  return text;
}

/** PostHog-style country / region / city table. */
function GeoLocationsTable({ rows = [], days = 30 }) {
  const [sortKey, setSortKey] = useState('users');
  const [sortDir, setSortDir] = useState('desc');
  const [countryFilter, setCountryFilter] = useState('all');
  const [cityQuery, setCityQuery] = useState('');

  const countryOptions = useMemo(() => {
    const set = new Set();
    rows.forEach((row) => {
      if (row.country) set.add(row.country);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (countryFilter !== 'all' && row.country !== countryFilter) return false;
      if (q) {
        const hay = `${row.city || ''} ${row.region || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, countryFilter, cityQuery]);

  const sorted = useMemo(() => {
    const list = [...filteredRows];
    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av || '').localeCompare(String(bv || '')) * dir;
    });
    return list;
  }, [filteredRows, sortKey, sortDir]);

  function toggleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir(key === 'country' || key === 'region' || key === 'city' ? 'asc' : 'desc');
  }

  function SortIcon({ column }) {
    if (sortKey !== column) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
  }

  function Th({ column, label, align = 'left' }) {
    return (
      <th className={`sticky top-0 z-[1] bg-[#f8f9fb] px-3 py-2.5 font-semibold ${align === 'right' ? 'text-right' : 'text-left'}`}>
        <button
          type="button"
          onClick={() => toggleSort(column)}
          className={`inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-slate-500 hover:text-slate-800 ${
            align === 'right' ? 'flex-row-reverse' : ''
          }`}
        >
          {label}
          <SortIcon column={column} />
        </button>
      </th>
    );
  }

  if (!rows.length) {
    return <AdminEmptyState title="No location rows" description="GeoIP rows appear after pageviews." compact />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        <h4 className="text-[15px] font-semibold tracking-tight text-slate-900">
          Country / region / city ({days}d)
        </h4>
        <p className="mt-0.5 text-[12px] text-slate-500">
          Visitor counts by GeoIP country, region, and city.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-700"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
          >
            <option value="all">All countries</option>
            {countryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            className="min-w-[160px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-700 placeholder:text-slate-400"
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
            placeholder="Filter city or region…"
          />
        </div>
      </div>
      <div className="max-h-[420px] overflow-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <Th column="country" label="Country" />
              <Th column="region" label="Region" />
              <Th column="city" label="City" />
              <Th column="events" label="Events" align="right" />
              <Th column="users" label="Users" align="right" />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-[13px] text-slate-500">
                  No rows match these filters.
                </td>
              </tr>
            ) : (
              sorted.map((row, idx) => {
                const country = cellText(row.country);
                const region = cellText(row.region);
                const city = cellText(row.city);
                return (
                  <tr
                    key={`${country}-${region}-${city}-${idx}`}
                    className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/80"
                  >
                    <td className="max-w-[160px] truncate px-3 py-2.5 text-slate-800" title={country}>
                      {country}
                    </td>
                    <td className="max-w-[160px] truncate px-3 py-2.5 text-slate-700" title={region}>
                      {region}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-2.5 text-slate-700" title={city}>
                      {city}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-slate-800">
                      {Number(row.events || 0).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums font-medium text-slate-900">
                      {Number(row.users || 0).toLocaleString()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
        {sorted.length.toLocaleString()} rows
        {filteredRows.length !== rows.length ? ` · filtered from ${rows.length}` : ''} · sort by
        clicking a column
      </div>
    </div>
  );
}

function toDayKey(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysAgoKey(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return toDayKey(d.toISOString());
}

function LatestVisitsTable({ rows = [] }) {
  const [country, setCountry] = useState('all');
  const [device, setDevice] = useState('all');
  const [pageQuery, setPageQuery] = useState('');
  const [search, setSearch] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [limit, setLimit] = useState(50);

  const countries = useMemo(() => {
    const set = new Set();
    rows.forEach((row) => {
      if (row.country) set.add(row.country);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const devices = useMemo(() => {
    const set = new Set();
    rows.forEach((row) => {
      const label = row.device || 'Unknown';
      set.add(label);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  function applyDatePreset(preset) {
    setDatePreset(preset);
    setLimit(50);
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    if (preset === 'today') {
      const today = daysAgoKey(0);
      setDateFrom(today);
      setDateTo(today);
      return;
    }
    if (preset === '7d') {
      setDateFrom(daysAgoKey(6));
      setDateTo(daysAgoKey(0));
      return;
    }
    if (preset === '14d') {
      setDateFrom(daysAgoKey(13));
      setDateTo(daysAgoKey(0));
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const pq = pageQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (country !== 'all' && row.country !== country) return false;
      if (device !== 'all' && (row.device || 'Unknown') !== device) return false;
      if (pq && !String(row.pathname || '').toLowerCase().includes(pq)) return false;
      if (dateFrom || dateTo) {
        const day = toDayKey(row.timestamp);
        if (!day) return false;
        if (dateFrom && day < dateFrom) return false;
        if (dateTo && day > dateTo) return false;
      }
      if (q) {
        const hay = [placeLabel(row), row.pathname, row.browser, row.os, row.device, row.country]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, country, device, pageQuery, search, dateFrom, dateTo]);

  const visible = filtered.slice(0, limit);
  const hasMore = filtered.length > limit;

  function clearFilters() {
    setCountry('all');
    setDevice('all');
    setPageQuery('');
    setSearch('');
    setDatePreset('all');
    setDateFrom('');
    setDateTo('');
    setLimit(50);
  }

  const selectClass =
    'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-700 outline-none focus:border-slate-400';
  const inputClass =
    'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-700 outline-none placeholder:text-slate-400 focus:border-slate-400';

  const filtersActive =
    country !== 'all' ||
    device !== 'all' ||
    pageQuery ||
    search ||
    datePreset !== 'all' ||
    dateFrom ||
    dateTo;

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Latest visits
            </h4>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Showing {visible.length.toLocaleString()} of {filtered.length.toLocaleString()}
              {filtered.length !== rows.length
                ? ` (filtered from ${rows.length.toLocaleString()})`
                : ''}
            </p>
          </div>
          {filtersActive && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-[12px] font-semibold text-slate-600 hover:text-slate-900"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Date range
            </span>
            <select
              className={`${selectClass} w-full`}
              value={datePreset}
              onChange={(e) => applyDatePreset(e.target.value)}
            >
              <option value="all">All time in feed</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="14d">Last 14 days</option>
              <option value="custom">Custom dates</option>
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              From
            </span>
            <input
              type="date"
              className={`${inputClass} w-full`}
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setDatePreset(e.target.value || dateTo ? 'custom' : 'all');
                setLimit(50);
              }}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              To
            </span>
            <input
              type="date"
              className={`${inputClass} w-full`}
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => {
                setDateTo(e.target.value);
                setDatePreset(e.target.value || dateFrom ? 'custom' : 'all');
                setLimit(50);
              }}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Country
            </span>
            <select
              className={`${selectClass} w-full`}
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setLimit(50);
              }}
            >
              <option value="all">All countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Device
            </span>
            <select
              className={`${selectClass} w-full`}
              value={device}
              onChange={(e) => {
                setDevice(e.target.value);
                setLimit(50);
              }}
            >
              <option value="all">All devices</option>
              {devices.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Page contains
            </span>
            <input
              className={`${inputClass} w-full`}
              value={pageQuery}
              onChange={(e) => {
                setPageQuery(e.target.value);
                setLimit(50);
              }}
              placeholder="/buyer-open-house"
            />
          </label>
          <label className="block min-w-0 sm:col-span-2 xl:col-span-6">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Search
            </span>
            <input
              className={`${inputClass} w-full`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(50);
              }}
              placeholder="City, browser, path…"
            />
          </label>
        </div>
      </div>

      <div className="max-h-[480px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-[1] bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-3 py-2 text-left">When</th>
              <th className="px-3 py-2 text-left">Where</th>
              <th className="px-3 py-2 text-left">Page</th>
              <th className="px-3 py-2 text-left">Device</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-[13px] text-slate-500">
                  No visits match these filters.
                </td>
              </tr>
            ) : (
              visible.map((row, idx) => (
                <tr key={`${row.timestamp}-${row.distinct_id}-${idx}`} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-3 py-2 text-[12px] text-slate-600">
                    {formatWhen(row.timestamp)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <p className="font-medium text-slate-800">{placeLabel(row)}</p>
                    </div>
                  </td>
                  <td className="max-w-[240px] truncate px-3 py-2 font-mono text-[12px] text-slate-500" title={row.pathname || ''}>
                    {row.pathname || '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-[12px] text-slate-500">
                    {[row.device, row.browser].filter(Boolean).join(' · ') || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {hasMore ? (
        <div className="border-t border-slate-100 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setLimit((n) => n + 50)}
            className="text-[12px] font-semibold text-slate-700 hover:text-slate-900"
          >
            Show 50 more ({filtered.length - visible.length} left)
          </button>
        </div>
      ) : null}
    </div>
  );
}

function StatusNote({ liveStatus, snapshotAt, links }) {
  if (liveStatus === 'live') return null;

  const when = snapshotAt
    ? new Date(snapshotAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  // Plain wording for admins: say the map may be out of date, not why (keys, deploys).
  let text = when ? `Map data may be out of date (last updated ${when}).` : 'Map data may be out of date.';
  if (liveStatus === 'error') {
    text = when
      ? `Couldn’t refresh the map. Showing numbers from ${when}.`
      : 'Couldn’t refresh the map. Showing the last known numbers.';
  }

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[12px] text-slate-600">
      <p className="leading-snug">{text}</p>
      {links?.dashboard ? (
        <a
          href={links.dashboard}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-800 hover:underline"
        >
          Live in PostHog <ExternalLink className="h-3 w-3" />
        </a>
      ) : null}
    </div>
  );
}

function GeoMap({
  points,
  metric = 'users',
  selectedCountry,
  onSelectCountry,
  mode = 'country',
  mapActive = true,
}) {
  const [tilesLoading, setTilesLoading] = useState(true);
  const [tilesError, setTilesError] = useState(false);
  const maxValue = useMemo(
    () => Math.max(...points.map((p) => metricValue(p, metric)), 1),
    [points, metric],
  );
  const center = points[0] ? [points[0].lat, points[0].lng] : [20, 0];
  const ordered = useMemo(
    () => [...points].sort((a, b) => metricValue(b, metric) - metricValue(a, metric)),
    [points, metric],
  );

  useEffect(() => {
    if (mapActive) {
      setTilesLoading(true);
      setTilesError(false);
    }
  }, [mapActive, mode, selectedCountry, ordered.length]);

  if (!points.length) {
    return (
      <div className="flex h-full min-h-[360px] items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50">
        <AdminEmptyState title="No map points yet" description="Locations appear after pageviews with GeoIP." compact />
      </div>
    );
  }

  if (!mapActive) {
    return (
      <div className="relative flex h-[360px] items-center justify-center rounded-2xl border border-slate-200/80 bg-[#F1F5F9] sm:h-[440px]">
        <Loader2 className="h-5 w-5 animate-spin text-[#0F172A]" aria-hidden />
      </div>
    );
  }

  if (tilesError) {
    return (
      <div className="flex h-[360px] items-center justify-center rounded-2xl border border-slate-200/80 bg-[#F1F5F9] px-4 text-center sm:h-[440px]">
        <p className="text-[14px] text-[#64748B]">Map unavailable · see the country list</p>
      </div>
    );
  }

  return (
    <div className="admin-geo-map relative h-[360px] overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F1F5F9] sm:h-[440px]">
      <style>{`
        .admin-geo-map .leaflet-container { font-family: inherit; background: #edf1f5; }
        .admin-geo-map .leaflet-control-zoom {
          border: none !important;
          box-shadow: 0 1px 2px rgb(15 23 42 / 0.08), 0 4px 12px rgb(15 23 42 / 0.06);
          overflow: hidden;
          border-radius: 10px;
        }
        .admin-geo-map .leaflet-control-zoom a {
          width: 30px; height: 30px; line-height: 30px;
          color: #0f172a !important; background: #fff !important;
          border-bottom: 1px solid #e2e8f0 !important;
          font-size: 15px; font-weight: 600;
        }
        .admin-geo-map .leaflet-control-zoom a:hover { background: #f8fafc !important; }
        .admin-geo-map .leaflet-control-zoom a:last-child { border-bottom: none !important; }
        .admin-geo-map .leaflet-control-attribution {
          background: rgb(255 255 255 / 0.82) !important;
          color: #94a3b8; font-size: 10px; border-radius: 8px 0 0 0;
          padding: 2px 8px; margin: 0; border: none; box-shadow: none;
        }
        .admin-geo-map .leaflet-control-attribution a { color: #64748b; }
        .admin-geo-map .leaflet-popup-content-wrapper {
          border-radius: 12px; padding: 0; box-shadow:
            0 1px 2px rgb(15 23 42 / 0.06), 0 10px 24px rgb(15 23 42 / 0.12);
          border: 1px solid #e2e8f0;
        }
        .admin-geo-map .leaflet-popup-content { margin: 10px 12px; min-width: 160px; }
        .admin-geo-map .leaflet-popup-tip { box-shadow: none; border: 1px solid #e2e8f0; }
        .admin-geo-map .leaflet-popup-close-button {
          color: #94a3b8 !important; font-size: 16px !important; top: 6px !important; right: 8px !important;
        }
        .admin-geo-map .leaflet-popup-close-button:hover { color: #0f172a !important; }
      `}</style>
      {tilesLoading ? (
        <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-[#F1F5F9]">
          <Loader2 className="h-5 w-5 animate-spin text-[#0F172A]" aria-label="Loading map" />
        </div>
      ) : null}
      <MapContainer
        key={`${mode}-${selectedCountry || 'world'}-${ordered.length}`}
        center={center}
        zoom={2}
        minZoom={1}
        maxZoom={9}
        scrollWheelZoom
        zoomControl
        className="h-full w-full"
        style={{ background: '#F1F5F9' }}
      >
        <TileLayer
          attribution="Tiles &copy; Esri"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
          eventHandlers={{
            loading: () => {
              setTilesLoading(true);
              setTilesError(false);
            },
            load: () => setTilesLoading(false),
            tileerror: () => {
              setTilesLoading(false);
              setTilesError(true);
            },
          }}
        />
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
          opacity={0.85}
        />
        <MapViewportSync active={mapActive} points={ordered} />
        {ordered.map((p) => {
          const value = metricValue(p, metric);
          const radius = radiusForMetric(value, maxValue, mode);
          const fill = markerFill(value, maxValue);
          const active = selectedCountry && p.country === selectedCountry;
          const dimmed = selectedCountry && p.country !== selectedCountry && mode === 'country';
          return (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lng]}
              radius={active ? radius * 1.12 : radius}
              pathOptions={{
                color: active ? '#0f172a' : '#ffffff',
                fillColor: fill,
                fillOpacity: dimmed ? 0.22 : mode === 'country' ? 0.55 : 0.78,
                weight: active ? 2.5 : mode === 'country' ? 1.5 : 2,
                opacity: dimmed ? 0.35 : 1,
              }}
              eventHandlers={{
                click: () => {
                  if (p.country && onSelectCountry) onSelectCountry(p.country);
                },
              }}
            >
              <Popup>
                <div className="pr-3">
                  <p className="text-[12px] font-semibold leading-snug text-slate-900">{p.label}</p>
                  <p className="mt-1 text-[11px] tabular-nums text-slate-600">
                    <span className="font-semibold text-slate-800">{Number(p.users || 0).toLocaleString()}</span> people
                    <span className="text-slate-300"> · </span>
                    {Number(p.events || 0).toLocaleString()} views
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                    {p.precision}
                    {p.share != null ? ` · ${p.share}% of traffic` : ''}
                  </p>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-white/90 px-2.5 py-1.5 text-[10px] font-medium text-slate-500 shadow-sm ring-1 ring-slate-200/80 backdrop-blur-sm">
        {mode === 'country' ? 'Bubble size = country volume · click to drill in' : 'City / region pins · click a country in the list to filter'}
      </div>
    </div>
  );
}

/**
 * Visitors whose city or region could not be detected arrive as a bare country name
 * (or "Unknown, Unknown, Japan"). Label them plainly so they read as a remainder, not a duplicate.
 */
function prettyPlace(name, country, tab) {
  let n = String(name || '')
    .replace(/\bUnknown,\s*/g, '')
    .replace(/,\s*Unknown\b/g, '')
    .replace(/\s·\sUnknown$/, '');
  if (country && n === country) {
    if (tab === 'cities') return `${country} (city not detected)`;
    if (tab === 'regions') return `${country} (region not detected)`;
  }
  return n;
}

function GeoRankList({
  tab,
  onTabChange,
  countries,
  regions,
  cities,
  metric,
  selectedCountry,
  onSelectCountry,
  countryCodes,
}) {
  const rows =
    tab === 'regions' ? regions : tab === 'cities' ? cities : countries;
  const max = Math.max(...rows.map((r) => metricValue(r, metric)), 1);
  const total = countries.reduce((s, r) => s + metricValue(r, metric), 0) || 1;

  const tabs = [
    { id: 'countries', label: 'Countries', count: countries.length },
    { id: 'regions', label: 'Regions', count: regions.length },
    { id: 'cities', label: 'Cities', count: cities.length },
  ];

  return (
    <div className="flex h-full min-h-[360px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white sm:min-h-[440px]">
      <div className="flex items-center gap-1 border-b border-slate-100 px-2 pt-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            className={`rounded-t-lg px-3 py-2 text-[12px] font-semibold transition ${
              tab === t.id
                ? 'bg-slate-50 text-slate-900 ring-1 ring-inset ring-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
            <span className="ml-1.5 tabular-nums text-slate-400">{t.count}</span>
          </button>
        ))}
      </div>

      {selectedCountry ? (
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
          <p className="truncate text-[12px] text-slate-600">
            Filtered to <span className="font-semibold text-slate-900">{selectedCountry}</span>
          </p>
          <button
            type="button"
            onClick={() => onSelectCountry(null)}
            className="shrink-0 text-[11px] font-semibold text-slate-700 hover:underline"
          >
            Clear
          </button>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto">
        {rows.length === 0 ? (
          <div className="p-4">
            <AdminEmptyState title="Nothing here" description="No rows for this breakdown." compact />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row, index) => {
              const value = metricValue(row, metric);
              const share = Math.round((value / (tab === 'countries' ? total : max)) * 100);
              const barPct = Math.max(4, Math.round((value / max) * 100));
              const name = row.name;
              const country = row.country || (tab === 'countries' ? name : null);
              const active = selectedCountry && country === selectedCountry;
              const flag = country ? flagEmoji(countryCodes[country]) : null;
              const users = Number(row.users ?? row.count ?? 0);
              const events = Number(row.events || 0);

              return (
                <li key={`${name}-${index}`}>
                  <button
                    type="button"
                    onClick={() => country && onSelectCountry(active ? null : country)}
                    className={`flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition hover:bg-slate-50 ${
                      active ? 'bg-blue-50/70' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 shrink-0 text-center text-[11px] tabular-nums text-slate-400">
                        {index + 1}
                      </span>
                      {flag ? <span className="text-[14px] leading-none">{flag}</span> : null}
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-900">
                        {name}
                      </span>
                      <span className="shrink-0 text-[12px] font-semibold tabular-nums text-slate-900">
                        {value.toLocaleString()}
                      </span>
                      <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-slate-400">
                        {share}%
                      </span>
                    </div>
                    <div className="ml-7 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600/80"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                    <div className="ml-7 flex gap-3 text-[10px] tabular-nums text-slate-400">
                      <span>{users.toLocaleString()} people</span>
                      <span>{events.toLocaleString()} views</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function AdminPosthogGeoPanel({ data, isLoading, days = 30, onDaysChange, mapActive = true }) {
  const [metric, setMetric] = useState('users');
  const [rankTab, setRankTab] = useState('countries');
  const [selectedCountry, setSelectedCountry] = useState(null);

  const locations = data?.locations || [];
  const countries = data?.countries || [];
  const regions = data?.regions || [];
  const cities = data?.cities || [];
  const recent = data?.recent || [];
  const totals = data?.totals || {};
  const links = data?.links || {};
  const activeDays = data?.days || days;

  const countryCodes = useMemo(() => {
    const map = {};
    locations.forEach((row) => {
      if (row.country && row.country_code) map[row.country] = row.country_code;
    });
    return map;
  }, [locations]);

  const filteredRegions = useMemo(() => {
    if (!selectedCountry) return regions;
    return regions.filter((r) => r.country === selectedCountry);
  }, [regions, selectedCountry]);

  const filteredCities = useMemo(() => {
    if (!selectedCountry) return cities;
    return cities.filter((c) => c.country === selectedCountry);
  }, [cities, selectedCountry]);

  const filteredLocations = useMemo(() => {
    if (!selectedCountry) return locations;
    return locations.filter((r) => r.country === selectedCountry);
  }, [locations, selectedCountry]);

  const countryPoints = useMemo(() => {
    const total = countries.reduce((s, r) => s + metricValue(r, metric), 0) || 1;
    return countries
      .map((row) => {
        const coords = resolveGeoCoords({ country: row.name });
        if (!coords) return null;
        const users = Number(row.users ?? row.count ?? 0);
        const events = Number(row.events || 0);
        return {
          id: `country-${row.name}`,
          label: row.name,
          country: row.name,
          users,
          events,
          lat: coords.lat,
          lng: coords.lng,
          precision: 'country',
          share: Math.round((metricValue(row, metric) / total) * 100),
        };
      })
      .filter(Boolean);
  }, [countries, metric]);

  const cityPoints = useMemo(() => {
    const base = buildGeoMapPoints(filteredLocations)
      .filter((p) => p.precision === 'city' || p.precision === 'region')
      .slice(0, 60);
    return base;
  }, [filteredLocations]);

  const mapMode = selectedCountry ? 'city' : 'country';
  const mapPoints = selectedCountry ? cityPoints : countryPoints;

  const countryBars = useMemo(
    () =>
      countries.slice(0, 8).map((row) => ({
        name: shortLabel(row.name, 14),
        fullName: row.name,
        users: Number(row.users ?? row.count ?? 0),
        events: Number(row.events || 0),
        value: Number(row.value || 0),
      })),
    [countries],
  );

  const countryPie = useMemo(() => {
    const top = countries.slice(0, 5).map((row) => ({
      name: row.name,
      users: Number(row.users ?? row.count ?? 0),
      events: Number(row.events || 0),
    }));
    const restUsers = countries.slice(5).reduce((s, r) => s + (Number(r.users ?? r.count) || 0), 0);
    if (restUsers > 0) top.push({ name: 'Other', users: restUsers, events: 0 });
    return top;
  }, [countries]);

  const cityBars = useMemo(() => {
    return (selectedCountry ? filteredCities : cities)
      .filter((row) => String(row.name || '').includes(','))
      .slice(0, 8)
      .map((row) => ({
        name: shortLabel(String(row.name).split(',')[0], 14),
        fullName: row.name,
        users: Number(row.users ?? row.count ?? 0),
        events: Number(row.events || 0),
      }));
  }, [cities, filteredCities, selectedCountry]);

  const topCountry = countries[0];
  const hasRows = countries.length > 0 || cities.length > 0;
  const uniqueCountries = countries.length;
  const uniqueCities = locations.filter((r) => r.city && r.city !== 'Unknown').length;

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
        <h3 className="mb-1 text-sm font-bold text-slate-900">Geography</h3>
        <AdminSkeletonCards count={3} />
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-slate-700" aria-hidden />
            <h3 className="text-sm font-bold text-slate-900">Geography</h3>
            {data?.liveStatus === 'live' ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Live PostHog
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 max-w-xl text-[12px] leading-snug text-slate-500">
            Web analytics geography · last {activeDays} days
            {topCountry ? ` · top ${topCountry.name}` : ''}.
            Click a country on the map or list to drill into cities.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {DAY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onDaysChange?.(opt.value)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  activeDays === opt.value
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setMetric('users')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                metric === 'users' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              People
            </button>
            <button
              type="button"
              onClick={() => setMetric('events')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                metric === 'events' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Views
            </button>
          </div>
          {links.webGeo || links.dashboard ? (
            <a
              href={links.webGeo || links.dashboard}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Open in PostHog <ExternalLink className="h-3 w-3" />
            </a>
          ) : null}
        </div>
      </div>

      <StatusNote liveStatus={data?.liveStatus} snapshotAt={data?.snapshotAt} links={links} />

      {!hasRows ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5">
          <p className="text-sm font-semibold text-slate-800">No geography yet</p>
          <p className="mt-1 text-[12px] leading-relaxed text-slate-600">
            Pageviews with location will plot on the map once people hit the site.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">People</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">
                {Number(totals.users || 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">Pageviews</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">
                {Number(totals.events || 0).toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">Countries</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">
                {uniqueCountries.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">Cities</p>
              <p className="text-xl font-bold tabular-nums text-slate-900">
                {uniqueCities.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.35fr_0.9fr]">
            <GeoMap
              mapActive={mapActive}
              points={mapPoints}
              metric={metric}
              mode={mapMode}
              selectedCountry={selectedCountry}
              onSelectCountry={(country) => {
                setSelectedCountry(country);
                if (country) setRankTab('cities');
              }}
            />
            <GeoRankList
              tab={rankTab}
              onTabChange={setRankTab}
              countries={countries}
              regions={filteredRegions}
              cities={filteredCities}
              metric={metric}
              selectedCountry={selectedCountry}
              onSelectCountry={(country) => {
                setSelectedCountry(country);
                if (country) setRankTab('cities');
              }}
              countryCodes={countryCodes}
            />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 sm:p-4">
              <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Share of people
              </h4>
              <p className="mb-2 text-[12px] text-slate-500">Traffic mix by country.</p>
              <div className="flex h-[240px] items-center gap-2">
                <div className="h-full min-w-0 flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={countryPie}
                        dataKey="users"
                        nameKey="name"
                        innerRadius={42}
                        outerRadius={70}
                        paddingAngle={2}
                        stroke="#fff"
                        strokeWidth={2}
                      >
                        {countryPie.map((entry, index) => (
                          <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="w-[46%] shrink-0 space-y-1.5">
                  {countryPie.map((row, index) => (
                    <li key={row.name}>
                      <button
                        type="button"
                        onClick={() => setSelectedCountry(row.name === 'Other' ? null : row.name)}
                        className="flex w-full items-center gap-2 text-left text-[11px] text-slate-700 hover:text-slate-900"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
                        />
                        <span className="truncate font-medium">{row.name}</span>
                        <span className="ml-auto tabular-nums text-slate-500">{row.users}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 sm:p-4">
                <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  People by country
                </h4>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={countryBars} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" width={88} tick={{ fill: '#334155', fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="users" name="People" fill="#1d4ed8" radius={[0, 6, 6, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 sm:p-4">
                <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {selectedCountry ? `Top cities · ${selectedCountry}` : 'Top cities'}
                </h4>
                <div className="h-52">
                  {cityBars.length === 0 ? (
                    <AdminEmptyState title="No cities yet" description="City fills when GeoIP resolves it." compact />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={cityBars}
                        margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                        <XAxis type="number" tick={{ fill: '#64748b', fontSize: 12 }} allowDecimals={false} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fill: '#334155', fontSize: 12 }}
                          interval={0}
                          width={92}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar dataKey="users" name="People" fill="#0369a1" radius={[0, 6, 6, 0]} barSize={16} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <GeoLocationsTable rows={filteredLocations} days={activeDays} />
          </div>

          {recent.length > 0 ? (
            <div className="mt-4">
              <LatestVisitsTable
                rows={selectedCountry ? recent.filter((r) => r.country === selectedCountry) : recent}
              />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
