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
  Copy,
  Mail,
  Info,
} from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { offerGate } from '@/lib/compareScoring';
import { trackHeatmapEvent } from '@/features/heatmap';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';
import { buyerViewPath } from '@/lib/buyerViewNavigation';
import {
  NOT_AVAILABLE,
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

const DEFAULT_REQUEST =
  'Hi \u2014 I am comparing homes in my HapSTR workspace. Could you share another listing with me for a side-by-side review?';

/**
 * Nothing is sent from here and nothing is written to the backend. The buyer copies the request, or opens it
 * in their own email app (a mailto: link they send themselves).
 */
function InviteRealtor() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(DEFAULT_REQUEST);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const mailto = `mailto:${validEmail ? encodeURIComponent(email.trim()) : ''}?subject=${encodeURIComponent('Another home to compare')}&body=${encodeURIComponent(message.trim())}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.trim());
      toast({ title: 'Message copied', description: 'Nothing was sent. Paste it into a message to your realtor.' });
    } catch {
      toast({ title: 'Could not copy', description: 'Select the text above and copy it by hand. Nothing was sent.' });
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 md:min-h-10 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-[#1A1A2E] underline decoration-[#E4DCD2] underline-offset-4 transition-colors hover:decoration-[#1A1A2E]"
      >
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        Ask your realtor to share another home
      </button>
    );
  }

  return (
    <div className={`${cardClass} cmp-ask w-full p-4 md:order-last md:basis-full md:p-6`} role="group" aria-label="Ask your realtor">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3EDE4] text-[#1A1A2E]" aria-hidden="true">
            <UserPlus className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[16px] font-bold leading-6 text-[#1A1A2E]">Ask your realtor</p>
            <p className="text-[14px] leading-5 text-[#5B5666]">HapSTR does not send this for you. Copy it, or open it in your email app and send it yourself.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#5B5666] transition-colors duration-150 hover:bg-[#F3EDE4] hover:text-[#1A1A2E] md:h-10 md:w-10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold leading-4 text-[#5B5666]">Realtor email <span className="font-normal">(optional)</span></span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@agency.com"
            autoComplete="email"
            className="hk-input"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[12px] font-semibold leading-4 text-[#5B5666]">Message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            className="hk-input resize-y py-2.5"
          />
        </label>
      </div>
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <a href={mailto} className="hk-btn">
          <Mail className="h-4 w-4" aria-hidden="true" /> Open in email
        </a>
        <button type="button" onClick={handleCopy} className="hk-btn hk-btn-primary">
          <Copy className="h-4 w-4" aria-hidden="true" /> Copy message
        </button>
      </div>
    </div>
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

/** "79/100" shown as a 20px number, a quiet "/100" and a thin bar. Same text for screen readers. */
function FactScoreValue({ value, best }) {
  const m = /^(\d+)\s*\/\s*100$/.exec(String(value));
  if (!m) return value;
  const n = Math.max(0, Math.min(100, Number(m[1])));
  return (
    <span className="inline-flex w-full max-w-[160px] flex-col gap-1.5 align-top">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="leading-none">
        <span className="text-[20px] font-extrabold leading-6">{n}</span>
        <span className={`ml-0.5 text-[12px] font-semibold ${best ? 'text-[#1F5A3D]' : 'text-[#5B5666]'}`}>/100</span>
      </span>
      <span aria-hidden="true" className="block h-1 w-full overflow-hidden rounded-full bg-[#E4DCD2]">
        <span className={`cmp-bar block h-full rounded-full ${best ? 'bg-[#1F5A3D]' : 'bg-[#1A1A2E]'}`} style={{ width: `${n}%` }} />
      </span>
    </span>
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
                {row.note && <span className="mt-0.5 block text-[12px] font-normal normal-case leading-4 tracking-normal text-[#5B5666]">{row.note}</span>}
              </div>
              {row.allSame ? (
                <div role="cell" className="col-span-full px-3 pb-3 pt-1 text-[14px] leading-5 text-[#5B5666] md:[grid-column:2/-1] md:px-4 md:py-3">
                  {row.values[0]}
                  <span className="block text-[12px] leading-4">Same in every home</span>
                </div>
              ) : (
                row.values.map((value, i) => {
                  const best = row.bestIndexes.includes(i);
                  const missing = value === NOT_AVAILABLE;
                  return (
                    <div
                      key={homes[i].slot.key}
                      role="cell"
                      className={`num min-w-0 break-words px-2 pb-3 pt-1 text-[14px] leading-5 md:px-4 md:py-3 ${best ? 'bg-[#EEF5EF] font-bold text-[#1F5A3D]' : missing ? 'text-[#5B5666]' : 'font-medium text-[#1A1A2E]'}`}
                    >
                      {best && <Check className="mr-0.5 inline h-3 w-3 align-[-1px] md:mr-1 md:h-3.5 md:w-3.5 md:align-[-2px]" aria-hidden="true" />}
                      {best && <span className="sr-only">Best value: </span>}
                      {missing ? <span className="font-normal">{NOT_AVAILABLE}</span> : row.label === 'Fact score' ? <FactScoreValue value={value} best={best} /> : value}
                    </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </div>

      <details className="mt-3 rounded-xl border border-[#E4DCD2] bg-[#FAF7F2] px-3 py-2 text-[12px] leading-4 text-[#5B5666]">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-[14px] font-semibold text-[#1A1A2E]">
          <Info className="h-4 w-4" aria-hidden="true" /> How the Fact score is worked out
        </summary>
        <p className="mt-1">
          It compares your picked homes on up to 8 listing facts: price, price per sqft, bedrooms, bathrooms, living area, lot size, year built and HOA fee.
          For price, price per sqft and HOA, the lowest value scores 100 and the others score lowest divided by theirs.
          For bedrooms, bathrooms, living area and lot size, the highest scores 100 and the others score theirs divided by highest.
          For year built, the newest scores 100 and each older year takes off 1 point. A fact counts only when at least 2 homes have it, and a score shows only when at least 3 facts count.
          It is not a valuation and ignores condition, location and your own preferences.
        </p>
      </details>

      {missingCount > 0 && (
        <button
          type="button"
          onClick={() => setShowMissing((v) => !v)}
          aria-expanded={showMissing}
          className="mt-3 inline-flex min-h-11 md:min-h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-[#1A1A2E] underline decoration-[#E4DCD2] underline-offset-4 hover:decoration-[#1A1A2E]"
        >
          <ChevronDown className={`h-4 w-4 transition-transform duration-150 ${showMissing ? 'rotate-180' : ''}`} aria-hidden="true" />
          {showMissing ? 'Hide rows with no data' : `Show ${missingCount} ${missingCount === 1 ? 'row' : 'rows'} with no data (${NOT_AVAILABLE})`}
        </button>
      )}
    </div>
  );
}

function InsightColumn({ slot, title, label, items, tone, missing = [] }) {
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
      {items.length ? (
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
      ) : (
        <p className="text-[14px] leading-5 text-[#5B5666]">
          {good ? 'No clear advantage on the facts available.' : 'No clear drawback on the facts available.'}
        </p>
      )}
      {missing.length > 0 && (
        <p className="mt-3 border-t border-[#E4DCD2] pt-2 text-[12px] leading-4 text-[#5B5666]">
          {NOT_AVAILABLE}: {missing.join(', ')}
        </p>
      )}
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
  const gate = offerGate(selectedCount);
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

        <div className="cmp-enter flex flex-col-reverse items-stretch gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between" style={{ '--i': 4 }}>
          <InviteRealtor />
          <div className="flex flex-col-reverse gap-2 md:ml-auto md:flex-row">
            <Link to="/my-properties/affordability" className={secondaryBtn}>Check costs</Link>
            {gate.enabled ? (
              <Link to="/my-properties/offer" className={primaryBtn}>
                Generate offer
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                aria-describedby="offer-hint"
                className="hk-btn"
              >
                Generate offer
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {!gate.enabled && (
          <p id="offer-hint" className="-mt-2 flex items-start gap-1.5 text-[12px] leading-4 text-[#5B5666] md:justify-end" data-testid="offer-hint">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{gate.hint}</span>
          </p>
        )}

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

            <SectionCard id="prefer" index={2} title="Why do we prefer one?" subtitle="Strengths of each home, from its listing facts and your own notes.">
              <div className={`grid gap-4 ${gridCols}`}>
                {insightCols.map((col) => (
                  <InsightColumn key={col.slot.key} slot={col.slot} title={col.title} items={col.pros} missing={col.missing} tone="pros" />
                ))}
              </div>
              <p className="mt-3 text-[12px] leading-4 text-[#5B5666]">
                A strength is a fact where the home is the best of the homes you picked. Nothing is filled in when a fact is missing.
              </p>
            </SectionCard>

            <SectionCard id="tradeoffs" index={3} title="What are we giving up?" subtitle="Trade-offs to weigh before you choose. Reflective, not negative.">
              <div className={`grid gap-4 ${gridCols}`}>
                {insightCols.map((col) => (
                  <InsightColumn key={col.slot.key} slot={col.slot} label={`If you choose ${col.slot.label}`} title={col.title} items={col.tradeoffs} tone="tradeoffs" />
                ))}
              </div>
            </SectionCard>

            <SectionCard id="readiness" index={4} title="Are we ready to make an offer?" subtitle="A simple checklist of what is recorded in your workspace. Nothing is estimated.">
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
                <p className="-mt-3 text-[12px] leading-4 text-[#5B5666]">
                  {insights.readiness.doneCount} of {insights.readiness.total} checks done, 20 points each.
                </p>
                <ul className="grid gap-2 md:grid-cols-2" aria-label="Readiness checklist">
                  {insights.readiness.checklist.map((c) => (
                    <li key={c.id} className="flex items-start gap-2 rounded-xl border border-[#E4DCD2] bg-white px-3 py-2.5 text-[14px] leading-5 text-[#1A1A2E]">
                      <span
                        className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${c.done ? 'bg-[#1F5A3D] text-white' : 'border border-[#CFC3B4] text-[#5B5666]'}`}
                        aria-hidden="true"
                      >
                        {c.done ? <Check className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{c.label}<span className="sr-only">{c.done ? ' (done)' : ' (not yet)'}</span></span>
                        <span className="block text-[12px] leading-4 text-[#5B5666]">{c.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>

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
                    {insights.readiness.questions.length ? (
                      <ul className="space-y-2">
                        {insights.readiness.questions.map((q) => (
                          <li key={q} className="flex items-start gap-2 text-[14px] leading-5 text-[#1A1A2E]">
                            <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#CFC3B4] text-[12px] font-bold leading-none text-[#5B5666]" aria-hidden="true">?</span>
                            {q}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[14px] leading-5 text-[#5B5666]">None recorded.</p>
                    )}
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
