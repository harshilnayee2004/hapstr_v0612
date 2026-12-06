import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Scale,
  X,
  UserPlus,
  Sparkles,
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  Home as HomeIcon,
  Minus,
} from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { trackHeatmapEvent } from '@/features/heatmap';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';
import { buyerViewPath } from '@/lib/buyerViewNavigation';
import {
  buildCompareInsights,
  buildComparisonRows,
  entryByShowcaseId,
  loadCompareSlots,
  saveCompareSlots,
} from '@/lib/compareHomes';
import '@/styles/compare.css';

const SLOTS = [
  { key: 'homeAId', label: 'Home A', short: 'A' },
  { key: 'homeBId', label: 'Home B', short: 'B' },
  { key: 'homeCId', label: 'Home C', short: 'C' },
];

const cardClass = 'rounded-2xl border border-[#E4DCD2] bg-white';
const secondaryBtn =
  'inline-flex min-h-11 md:min-h-10 items-center justify-center gap-2 rounded-full border border-[#E4DCD2] bg-white px-5 text-[14px] font-semibold text-[#1A1A2E] transition-colors duration-150 hover:bg-[#F3EDE4]';
const primaryBtn =
  'inline-flex min-h-11 md:min-h-10 items-center justify-center gap-2 rounded-full bg-[#1A1A2E] px-5 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-[#2A2A44]';

function PhotoOrPlaceholder({ showcase, className = '', iconSize = 28, label = true }) {
  if (showcase?.thumbnail_url) {
    return <img src={showcase.thumbnail_url} alt="" loading="lazy" className={`h-full w-full object-cover ${className}`} />;
  }
  return (
    <div className={`flex h-full w-full flex-col items-center justify-center gap-1 bg-[#F3EDE4] text-[#5B5666] ${className}`}>
      <HomeIcon width={iconSize} height={iconSize} strokeWidth={1.5} aria-hidden="true" />
      {label && <span className="text-[12px] font-medium">No photo yet</span>}
    </div>
  );
}

function SectionCard({ index, title, subtitle, children, id }) {
  return (
    <section id={id} className={`${cardClass} cmp-reveal`}>
      <div className="flex items-start gap-3 border-b border-[#E4DCD2] px-4 py-4 md:px-6">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A1A2E] text-[12px] font-bold text-white" aria-hidden="true">
          {index}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[20px] font-bold leading-7 text-[#1A1A2E]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[14px] leading-5 text-[#5B5666]">{subtitle}</p>}
        </div>
      </div>
      <div className="px-4 py-4 md:px-6 md:py-6">{children}</div>
    </section>
  );
}

function CompareHomeSlot({ slot, entry, entries, onSelect, onRemove, excludeIds = [], index }) {
  const showcase = entry?.showcase;
  const lead = entry?.lead;
  const workspacePath = showcase?.share_token
    ? buyerViewPath(showcase.share_token, { from: 'compare' })
    : null;
  const excluded = new Set(excludeIds.filter(Boolean));
  const options = entries.filter((item) => item.showcase?.id && !excluded.has(item.showcase.id) && item.showcase.id !== showcase?.id);

  if (!showcase) {
    return (
      <div
        className="cmp-enter flex min-h-[160px] w-[80%] shrink-0 snap-start flex-col justify-between rounded-2xl border border-dashed border-[#CFC3B4] bg-[#F3EDE4]/50 p-4 md:w-auto"
        style={{ '--i': index }}
      >
        <div>
          <span className="inline-flex h-6 items-center rounded-full bg-white px-2.5 text-[12px] font-bold text-[#1A1A2E] ring-1 ring-[#E4DCD2]">{slot.label}</span>
          <p className="mt-3 text-[16px] font-semibold text-[#1A1A2E]">Add a home</p>
          <p className="mt-1 text-[14px] leading-5 text-[#5B5666]">
            {options.length ? 'Choose one of your saved homes.' : 'No more saved homes to add yet.'}
          </p>
        </div>
        {options.length > 0 ? (
          <label className="relative mt-4 block">
            <span className="sr-only">Select a saved home for {slot.label}</span>
            <select
              value=""
              onChange={(e) => onSelect(e.target.value || null)}
              className="min-h-11 md:min-h-10 w-full appearance-none rounded-full border border-[#E4DCD2] bg-white px-4 pr-10 text-[14px] text-[#1A1A2E]"
            >
              <option value="">Choose a saved home…</option>
              {options.map((item) => (
                <option key={item.showcase.id} value={item.showcase.id}>
                  {item.showcase.title || item.lead?.property_viewed}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B5666]" aria-hidden="true" />
          </label>
        ) : null}
      </div>
    );
  }

  const badge = lead?.purchase_readiness || showcase.status;

  return (
    <article
      className={`${cardClass} cmp-card cmp-enter w-[80%] shrink-0 snap-start overflow-hidden shadow-[0_1px_2px_rgba(26,26,46,0.04)] md:w-auto`}
      style={{ '--i': index }}
      aria-label={`${slot.label}: ${showcase.title}`}
    >
      <div className="relative h-28 bg-[#F3EDE4] md:h-32">
        <PhotoOrPlaceholder showcase={showcase} />
        <span className="absolute left-3 top-3 inline-flex h-6 items-center rounded-full bg-white px-2.5 text-[12px] font-bold text-[#1A1A2E] shadow-sm">{slot.label}</span>
        <button
          type="button"
          onClick={onRemove}
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#1A1A2E] shadow-sm transition-colors hover:bg-white md:h-8 md:w-8"
          aria-label={`Remove ${slot.label} from comparison`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
        {badge && (
          <span className="absolute bottom-3 left-3 inline-flex h-6 items-center rounded-full bg-[#1A1A2E] px-2.5 text-[12px] font-semibold text-white">
            {badge}
          </span>
        )}
      </div>

      <div className="p-4">
        <h3 className="line-clamp-2 min-h-12 text-[16px] font-bold leading-6 text-[#1A1A2E]">{showcase.title}</h3>
        {showcase.address && <p className="mt-1 line-clamp-1 text-[12px] leading-4 text-[#5B5666]">{showcase.address}</p>}
        {showcase.price && <p className="num mt-2 text-[20px] font-extrabold leading-7 text-[#1A1A2E]">{showcase.price}</p>}
      </div>

      {(workspacePath || options.length > 0) && (
      <div className="flex items-center justify-between gap-2 border-t border-[#E4DCD2] px-3 py-1">
        {workspacePath ? (
          <Link
            to={workspacePath}
            className="inline-flex min-h-11 md:min-h-9 items-center gap-1.5 rounded-lg px-2 text-[12px] font-semibold text-[#1A1A2E] hover:bg-[#F3EDE4]"
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" /> Buyer view
          </Link>
        ) : <span />}
        {options.length > 0 && (
          <label className="relative inline-flex items-center">
            <span className="sr-only">Change {slot.label}</span>
            <select
              value=""
              onChange={(e) => onSelect(e.target.value || null)}
              className="min-h-11 md:min-h-9 cursor-pointer appearance-none rounded-lg bg-transparent py-1 pl-2 pr-6 text-[12px] font-semibold text-[#1A1A2E] hover:bg-[#F3EDE4]"
            >
              <option value="" disabled>Change home</option>
              {options.map((item) => (
                <option key={item.showcase.id} value={item.showcase.id}>
                  {item.showcase.title || item.lead?.property_viewed}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[#5B5666]" aria-hidden="true" />
          </label>
        )}
      </div>
      )}
    </article>
  );
}

function InviteRealtor({ user }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(
    'Hi — I am comparing homes in my workspace. Could you share another listing to my buyer dashboard for side-by-side review?',
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!email.trim()) return;
    const key = `hapstr-compare-invite-${user?.email || 'guest'}`;
    try {
      const prev = JSON.parse(localStorage.getItem(key) || '[]');
      prev.push({ email: email.trim(), message: message.trim(), at: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(prev.slice(-10)));
    } catch {
      // ignore
    }
    toast({
      title: 'Invite sent',
      description: 'Your realtor can upload a listing to your dashboard for comparison.',
    });
    setOpen(false);
    setEmail('');
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 md:min-h-10 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-[#1A1A2E] underline decoration-[#E4DCD2] underline-offset-4 transition-colors hover:decoration-[#1A1A2E]"
      >
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        Invite your realtor to share another home
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`${cardClass} w-full space-y-3 p-4 md:max-w-xl`}>
      <div className="flex items-center gap-2">
        <UserPlus className="h-4 w-4 text-[#1A1A2E]" aria-hidden="true" />
        <p className="text-[14px] font-bold text-[#1A1A2E]">Invite your realtor</p>
      </div>
      <label className="block">
        <span className="sr-only">Realtor email</span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Realtor email"
          required
          className="min-h-11 md:min-h-10 w-full rounded-xl border border-[#E4DCD2] bg-[#FAF7F2] px-3 text-[14px] text-[#1A1A2E] placeholder:text-[#5B5666]"
        />
      </label>
      <label className="block">
        <span className="sr-only">Message</span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          className="w-full resize-y rounded-xl border border-[#E4DCD2] bg-[#FAF7F2] px-3 py-2 text-[14px] leading-5 text-[#1A1A2E]"
        />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="min-h-11 md:min-h-10 rounded-full px-4 text-[14px] font-semibold text-[#5B5666] hover:text-[#1A1A2E]">
          Cancel
        </button>
        <button type="submit" className={primaryBtn}>Send invite</button>
      </div>
    </form>
  );
}

function HeadCell({ slot, entry }) {
  const showcase = entry.showcase;
  return (
    <div role="columnheader" className="flex min-w-0 flex-col gap-2 px-2 py-3 md:flex-row md:items-center md:gap-3 md:px-4">
      <div className="flex items-center gap-2 md:contents">
        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[#F3EDE4] md:h-10 md:w-10">
          <PhotoOrPlaceholder showcase={showcase} iconSize={18} label={false} />
        </div>
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1A1A2E] text-[12px] font-bold text-white md:hidden" aria-hidden="true">{slot.short}</span>
      </div>
      <div className="min-w-0">
        <p className="line-clamp-2 text-[12px] font-bold leading-4 text-[#1A1A2E] md:text-[14px] md:leading-5">
          <span className="hidden text-[#5B5666] md:inline">{slot.short} · </span>{showcase.title}
        </p>
        {showcase.price && <p className="num mt-0.5 text-[12px] font-semibold leading-4 text-[#5B5666]">{showcase.price}</p>}
      </div>
    </div>
  );
}

function CompareTable({ homes, rows }) {
  const [showMissing, setShowMissing] = useState(false);
  const missingCount = rows.filter((r) => r.allMissing).length;
  const shown = showMissing ? rows : rows.filter((r) => !r.allMissing);
  const style = { '--n': homes.length };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5B5666]">
        <span>Side-by-side facts from your workspaces and listing data.</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-[#EEF5EF] text-[#1F5A3D]"><Check className="h-3 w-3" aria-hidden="true" /></span>
          Best value in the row
        </span>
      </div>

      <div role="table" aria-label="Home comparison" className="rounded-xl border border-[#E4DCD2]">
        <div role="rowgroup" className="cmp-thead rounded-t-xl">
          <div role="row" className="cmp-grid" style={style}>
            <div role="columnheader" className="hidden items-end px-4 py-3 text-[12px] font-bold uppercase tracking-wider text-[#5B5666] md:flex">Detail</div>
            {homes.map(({ slot, entry }) => <HeadCell key={slot.key} slot={slot} entry={entry} />)}
          </div>
        </div>
        <div role="rowgroup">
          {shown.map((row) => (
            <div key={row.label} role="row" className="cmp-grid cmp-row border-b border-[#E4DCD2] last:border-b-0" style={style}>
              <div role="rowheader" className="col-span-full px-3 pt-3 text-[12px] font-bold uppercase tracking-wider text-[#5B5666] md:col-span-1 md:px-4 md:py-3 md:text-[14px] md:font-semibold md:normal-case md:tracking-normal">
                {row.label}
              </div>
              {row.allSame ? (
                <div role="cell" className="col-span-full px-3 pb-3 pt-1 text-[14px] leading-5 text-[#5B5666] md:[grid-column:2/-1] md:px-4 md:py-3">
                  {row.values[0]}
                  <span className="block text-[12px] leading-4">Same in every home</span>
                </div>
              ) : (
                row.values.map((value, i) => {
                  const best = row.bestIndexes.includes(i);
                  const missing = value === '—';
                  return (
                    <div
                      key={homes[i].slot.key}
                      role="cell"
                      className={`num min-w-0 break-words px-3 pb-3 pt-1 text-[14px] leading-5 md:px-4 md:py-3 ${best ? 'bg-[#EEF5EF] font-bold text-[#1F5A3D]' : missing ? 'text-[#5B5666]' : 'font-medium text-[#1A1A2E]'}`}
                    >
                      {best && <Check className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />}
                      {best && <span className="sr-only">Best value: </span>}
                      {missing ? <><span aria-hidden="true">—</span><span className="sr-only">Not available</span></> : value}
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </div>

      {missingCount > 0 && (
        <button
          type="button"
          onClick={() => setShowMissing((v) => !v)}
          aria-expanded={showMissing}
          className="mt-3 inline-flex min-h-11 md:min-h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-[#1A1A2E] underline decoration-[#E4DCD2] underline-offset-4 hover:decoration-[#1A1A2E]"
        >
          <ChevronDown className={`h-4 w-4 transition-transform duration-150 ${showMissing ? 'rotate-180' : ''}`} aria-hidden="true" />
          {showMissing ? 'Hide rows with no data' : `Show ${missingCount} ${missingCount === 1 ? 'row' : 'rows'} with no data`}
        </button>
      )}
    </div>
  );
}

function InsightColumn({ slot, title, label, items, tone }) {
  const good = tone === 'pros';
  return (
    <div className="h-full rounded-xl border border-[#E4DCD2] bg-[#FAF7F2] p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1A1A2E] text-[12px] font-bold text-white" aria-hidden="true">{slot.short}</span>
        <div className="min-w-0">
          {label && <p className="text-[12px] font-semibold leading-4 text-[#5B5666]">{label}</p>}
          <p className="line-clamp-2 text-[14px] font-bold leading-5 text-[#1A1A2E]">{title}</p>
        </div>
      </div>
      <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#5B5666]">{good ? 'Pros' : 'Trade-offs'}</p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-[14px] leading-5 text-[#1A1A2E]">
            {good
              ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1F5A3D]" aria-hidden="true" />
              : <Minus className="mt-0.5 h-4 w-4 shrink-0 text-[#8A4B08]" aria-hidden="true" />}
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="cmp" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-6 md:py-8">
        <div className="space-y-2">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-[#E4DCD2]" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#E4DCD2]/70" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-[#E4DCD2]/60" />)}
        </div>
        <span className="sr-only">Loading your saved homes…</span>
      </div>
    </div>
  );
}

export default function CompareHomes() {
  const { user, entries, isLoading } = useBuyerSharedProperties();
  const [slots, setSlots] = useState({ homeAId: null, homeBId: null, homeCId: null });
  const [barOn, setBarOn] = useState(false);

  useEffect(() => {
    if (!user) return;
    const saved = loadCompareSlots(user);
    if (saved.homeAId || saved.homeBId || saved.homeCId) {
      setSlots({
        homeAId: saved.homeAId || null,
        homeBId: saved.homeBId || null,
        homeCId: saved.homeCId || null,
      });
      return;
    }
    const ids = entries.map((e) => e.showcase?.id).filter(Boolean);
    if (ids.length >= 3) {
      setSlots({ homeAId: ids[0], homeBId: ids[1], homeCId: ids[2] });
    } else if (ids.length >= 2) {
      setSlots({ homeAId: ids[0], homeBId: ids[1], homeCId: null });
    } else if (ids.length === 1) {
      setSlots({ homeAId: ids[0], homeBId: null, homeCId: null });
    }
  }, [user, entries]);

  useEffect(() => {
    if (!user) return;
    saveCompareSlots(user, slots);
  }, [user, slots]);

  const entryBySlot = {
    homeAId: entryByShowcaseId(entries, slots.homeAId),
    homeBId: entryByShowcaseId(entries, slots.homeBId),
    homeCId: entryByShowcaseId(entries, slots.homeCId),
  };
  // Every selected home, in slot order (fixes the old A+B-only table).
  const selected = SLOTS
    .map((slot) => ({ slot, entry: entryBySlot[slot.key] }))
    .filter((item) => item.entry?.showcase);
  const selectedCount = selected.length;
  const canCompare = selectedCount >= 2;
  const [first, second, third] = selected.map((item) => item.entry);

  useEffect(() => {
    if (!canCompare) return;
    trackHeatmapEvent({ event_type: 'listing_compare', user_id: user?.email, listing_id: first.showcase.id, realtor_id: first.showcase.created_by_id });
    trackHeatmapEvent({ event_type: 'listing_compare', user_id: user?.email, listing_id: second.showcase.id, realtor_id: second.showcase.created_by_id });
  }, [canCompare, slots.homeAId, slots.homeBId, slots.homeCId]);

  const commentsQuery = (key, id) => ({
    queryKey: [key, id],
    queryFn: async () => {
      const { comments } = await listClassicWorkspaceComments({ showcase_id: id, limit: 100 });
      return comments;
    },
    enabled: !!id,
  });
  const { data: commentsA = [] } = useQuery(commentsQuery('compare-comments-a', slots.homeAId));
  const { data: commentsB = [] } = useQuery(commentsQuery('compare-comments-b', slots.homeBId));
  const { data: commentsC = [] } = useQuery(commentsQuery('compare-comments-c', slots.homeCId));
  const commentsBySlot = { homeAId: commentsA, homeBId: commentsB, homeCId: commentsC };
  const [firstComments, secondComments, thirdComments] = selected.map((item) => commentsBySlot[item.slot.key]);

  const rows = useMemo(
    () => (canCompare ? buildComparisonRows(...selected.map((item) => item.entry)) : []),
    [canCompare, slots.homeAId, slots.homeBId, slots.homeCId, entries],
  );

  const insights = useMemo(
    () => (canCompare
      ? buildCompareInsights({
        homeA: first,
        homeB: second,
        homeC: third || null,
        commentsA: firstComments,
        commentsB: secondComments,
        commentsC: thirdComments || [],
        user,
      })
      : null),
    [canCompare, slots.homeAId, slots.homeBId, slots.homeCId, entries, commentsA, commentsB, commentsC, user],
  );
  const insightCols = insights
    ? [insights.homeA, insights.homeB, insights.homeC].filter(Boolean).map((col, i) => ({ ...col, slot: selected[i].slot }))
    : [];

  useEffect(() => {
    if (!insights) { setBarOn(false); return undefined; }
    const t = setTimeout(() => setBarOn(true), 120);
    return () => clearTimeout(t);
  }, [insights]);

  const setSlot = (slot, showcaseId) => {
    setSlots((prev) => ({ ...prev, [slot]: showcaseId }));
  };

  if (isLoading) return <LoadingState />;

  const hasSavedHomes = entries.some((e) => e.showcase?.id);
  const gridCols = insightCols.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2';

  return (
    <div className="cmp">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-6 md:py-8">
        <header className="cmp-enter flex flex-wrap items-start justify-between gap-3" style={{ '--i': 0 }}>
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4DCD2] bg-white text-[#1A1A2E]" aria-hidden="true">
              <Scale className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-[28px] font-extrabold leading-9 text-[#1A1A2E]">Compare homes</h1>
              <p className="mt-1 max-w-xl text-[14px] leading-5 text-[#5B5666]">
                Pick up to 3 saved homes and see what really sets them apart.
              </p>
            </div>
          </div>
          <span className="num inline-flex h-8 items-center rounded-full border border-[#E4DCD2] bg-white px-3 text-[12px] font-bold text-[#1A1A2E]" aria-live="polite">
            {selectedCount} of 3 selected
          </span>
        </header>

        {hasSavedHomes && (
        <div className="cmp-swipe -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pb-0" aria-label="Selected homes">
          {SLOTS.map((slot, i) => {
            const others = SLOTS.filter((s) => s.key !== slot.key).map((s) => slots[s.key]);
            return (
              <CompareHomeSlot
                key={slot.key}
                slot={slot}
                index={i + 1}
                entry={entryBySlot[slot.key]}
                entries={entries}
                excludeIds={others}
                onSelect={(id) => setSlot(slot.key, id)}
                onRemove={() => setSlot(slot.key, null)}
              />
            );
          })}
        </div>
        )}

        <div className="cmp-enter flex flex-col-reverse items-stretch gap-3 md:flex-row md:items-center md:justify-between" style={{ '--i': 4 }}>
          <InviteRealtor user={user} />
          <div className="flex flex-col-reverse gap-2 md:flex-row">
            <Link to="/my-properties/affordability" className={secondaryBtn}>Check costs</Link>
            <Link to="/my-properties/offer" className={primaryBtn}>
              Generate offer
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {!canCompare ? (
          <div className={`${cardClass} cmp-enter px-6 py-12 text-center`} style={{ '--i': 5 }}>
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EDE4] text-[#1A1A2E]" aria-hidden="true">
              <Scale className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-[20px] font-bold text-[#1A1A2E]">
              {selectedCount === 1 ? 'Add one more home to compare' : hasSavedHomes ? 'Pick two homes to start' : 'No saved homes yet'}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-[14px] leading-5 text-[#5B5666]">
              {selectedCount === 1
                ? 'Use the empty card above to choose a second saved home. The side-by-side table appears right away.'
                : hasSavedHomes
                  ? 'Choose from your saved homes above. You can compare up to three.'
                  : 'Save homes from Browse, or ask your realtor to share a listing, then come back here.'}
            </p>
            {!hasSavedHomes && (
              <Link to="/my-properties/collect" className={`${primaryBtn} mt-5`}>
                Browse homes
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <>
            <SectionCard id="differences" index={1} title="What is different?" subtitle="The details that set these homes apart.">
              <CompareTable homes={selected} rows={rows} />
            </SectionCard>

            <SectionCard id="prefer" index={2} title="Why do we prefer one?" subtitle="Strengths of each home, from your browsing, questions and tour notes.">
              <div className={`grid gap-4 ${gridCols}`}>
                {insightCols.map((col) => (
                  <InsightColumn key={col.slot.key} slot={col.slot} title={col.title} items={col.pros} tone="pros" />
                ))}
              </div>
              {insights.homeC && (
                <p className="mt-3 text-[12px] leading-4 text-[#5B5666]">Home C is measured against Home A. Homes A and B are measured against each other.</p>
              )}
            </SectionCard>

            <SectionCard id="tradeoffs" index={3} title="What are we giving up?" subtitle="Trade-offs to weigh before you choose. Reflective, not negative.">
              <div className={`grid gap-4 ${gridCols}`}>
                {insightCols.map((col) => (
                  <InsightColumn key={col.slot.key} slot={col.slot} label={`If you choose ${col.slot.label}`} title={col.title} items={col.tradeoffs} tone="tradeoffs" />
                ))}
              </div>
            </SectionCard>

            <SectionCard id="readiness" index={4} title="Are we ready to make an offer?" subtitle="Based on workspace activity, concerns and open questions.">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#5B5666]">Decision readiness</p>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-[#E4DCD2]"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={insights.readiness.percent}
                      aria-label="Decision readiness"
                    >
                      <div
                        className="cmp-bar h-full rounded-full bg-[#1A1A2E]"
                        style={{ width: `${barOn ? insights.readiness.percent : 0}%` }}
                      />
                    </div>
                  </div>
                  <p className="num shrink-0 text-[40px] font-extrabold leading-none text-[#1A1A2E]">
                    {insights.readiness.percent}%
                  </p>
                </div>
                {insights.homeC && (
                  <p className="-mt-3 text-[12px] leading-4 text-[#5B5666]">Readiness is based on {selected[0].slot.label} and {selected[1].slot.label}.</p>
                )}

                {insights.readiness.readyForOffer && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#E4DCD2] bg-[#EEF5EF] px-4 py-3">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#1F5A3D]" aria-hidden="true" />
                    <p className="text-[14px] font-semibold text-[#1A1A2E]">
                      You&apos;re ready to discuss an offer with your realtor.
                    </p>
                  </div>
                )}

                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#5B5666]">Remaining unanswered questions</p>
                    <ul className="space-y-2">
                      {insights.readiness.questions.map((q) => (
                        <li key={q} className="flex items-start gap-2 text-[14px] leading-5 text-[#1A1A2E]">
                          <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#CFC3B4] text-[12px] font-bold leading-none text-[#5B5666]" aria-hidden="true">?</span>
                          {q}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#5B5666]">Suggested next actions</p>
                    <ul className="space-y-2">
                      {insights.readiness.actions.map((a) => (
                        <li key={a} className="flex items-start gap-2 text-[14px] leading-5 text-[#1A1A2E]">
                          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#1A1A2E]" aria-hidden="true" />
                          {a}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </SectionCard>
          </>
        )}
      </div>
    </div>
  );
}
