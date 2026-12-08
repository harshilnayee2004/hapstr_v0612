import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {
  Box,
  Check,
  Compass,
  ExternalLink,
  Eye,
  Home,
  IdCard,
  LayoutGrid,
  List as ListIcon,
  Lock,
  Search,
  Star,
  User,
  X,
} from 'lucide-react';
import {
  buildListingPlatformTabs,
  buildSavedListingCards,
  filterShowcasesByPlatform,
  getRealtorOtherListings,
  loadBuyerCardWallet,
  syncWalletFromBuyerLeads,
  updateListingCardEntry,
} from '@/lib/buyerBusinessCardWallet';
import { buyerViewPath } from '@/lib/buyerViewNavigation';
import '@/styles/business-cards.css';

const BTN_OUTLINE =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#E4DCD2] bg-white px-4 text-[14px] font-semibold text-[#1A1A2E] transition-colors duration-150 hover:bg-[#F3EDE4]';
const BTN_INK =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#1A1A2E] px-4 text-[14px] font-semibold text-white transition-colors duration-150 hover:bg-[#2A2A44]';
const LABEL = 'text-[12px] font-bold uppercase tracking-[0.06em] text-[#5B5666]';

const SORTS = [
  { id: 'recent', label: 'Newest first' },
  { id: 'name', label: 'Name A–Z' },
  { id: 'rating', label: 'Top rated' },
];

function dedupeByShowcase(leads) {
  const byShowcase = new Map();
  for (const lead of leads) {
    if (!lead.showcase_id || byShowcase.has(lead.showcase_id)) continue;
    byShowcase.set(lead.showcase_id, lead);
  }
  return Array.from(byShowcase.values());
}

function formatSavedWhen(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString();
}

function prettySource(source) {
  const text = String(source || '').trim();
  if (!text) return 'Shared listing';
  if (/^qr\b/i.test(text)) return `QR${text.slice(2)}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function initialsOf(name) {
  const words = String(name || '')
    .replace(/[^\p{L}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}

/** A scan we can't use: too small to read, or one flat colour (e.g. a placeholder). */
function isUsableImage(img) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (w > 0 && (w < 200 || h < 110)) return false;
  try {
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);
    let min = 255;
    let max = 0;
    for (let i = 0; i < data.length; i += 4) {
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (v < min) min = v;
      if (v > max) max = v;
      const spread = Math.max(Math.abs(data[i] - data[0]), Math.abs(data[i + 1] - data[1]), Math.abs(data[i + 2] - data[2]));
      if (spread > 10) return true;
    }
    return max - min > 10;
  } catch {
    return true; // cross-origin pixels can't be read: trust the image
  }
}

/** Monogram card: the fallback whenever there is no readable card image. */
function MonogramCard({ name, hasName, subtitle, compact = false }) {
  const initials = hasName ? initialsOf(name) : '';
  return (
    <div className="bcw-mono flex h-full w-full flex-col justify-between p-4 md:p-5" role="img" aria-label={`${name} — business card`}>
      <div className="flex items-start justify-between gap-3">
        <span
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#FAF7F2]/30 bg-[#FAF7F2]/10 text-[16px] font-extrabold tracking-wide"
          aria-hidden="true"
        >
          {initials || <User className="h-5 w-5" />}
        </span>
        <span className="pt-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#E4DCD2]">E-business card</span>
      </div>
      <div className="min-w-0">
        <p className={`line-clamp-2 font-extrabold leading-tight text-[#FAF7F2] ${compact ? 'text-[16px]' : 'text-[20px]'}`}>{name}</p>
        {subtitle ? <p className="mt-1 truncate text-[14px] text-[#E4DCD2]">{subtitle}</p> : null}
      </div>
    </div>
  );
}

/** Fixed 7:4 header. Real scan -> contain on neutral; missing / broken / tiny / flat colour -> monogram. */
function CardArt({ card, compact, onUsable }) {
  const url = card.businessCardUrl;
  const [state, setState] = useState(url ? 'loading' : 'none');
  useEffect(() => {
    setState(url ? 'loading' : 'none');
  }, [url]);
  useEffect(() => {
    onUsable?.(state === 'ok');
  }, [state, onUsable]);
  const showImage = Boolean(url) && state !== 'bad';
  const subtitle = card.brokerage || 'Real estate agent';
  return (
    <div className="bcw-media relative aspect-[7/4] w-full overflow-hidden bg-[#F3EDE4]">
      {state !== 'ok' ? <MonogramCard name={card.realtorName} hasName={card.hasAgentName} subtitle={subtitle} compact={compact} /> : null}
      {showImage ? (
        <img
          src={url}
          alt={`${card.realtorName} business card`}
          loading="lazy"
          decoding="async"
          onLoad={(event) => setState(isUsableImage(event.currentTarget) ? 'ok' : 'bad')}
          onError={() => setState('bad')}
          className={`absolute inset-0 h-full w-full object-contain p-3 ${state === 'ok' ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : null}
    </div>
  );
}

function StarRating({ value, onChange, name }) {
  const [hover, setHover] = useState(0);
  const [popped, setPopped] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex items-center gap-2">
      <div role="group" aria-label={`Your rating for ${name}`} className="-ml-1.5 flex items-center" onMouseLeave={() => setHover(0)}>
        {Array.from({ length: 5 }).map((_, index) => {
          const score = index + 1;
          const active = score <= shown;
          return (
            <button
              key={score}
              type="button"
              aria-label={`Rate ${score} star${score === 1 ? '' : 's'}`}
              aria-pressed={score === value}
              data-pop={popped === score ? 'true' : 'false'}
              onMouseEnter={() => setHover(score)}
              onFocus={() => setHover(score)}
              onBlur={() => setHover(0)}
              onClick={() => {
                setPopped(score === value ? 0 : score);
                onChange(score === value ? 0 : score);
              }}
              className="bcw-star inline-flex h-9 w-9 items-center justify-center rounded-full"
            >
              <Star
                className="h-6 w-6"
                strokeWidth={1.75}
                style={active ? { color: '#B7791F', fill: '#E8A317' } : { color: '#8A8275', fill: 'transparent' }}
              />
            </button>
          );
        })}
      </div>
      <span className="text-[14px] text-[#5B5666]" aria-live="polite">
        {value ? `${value} of 5` : 'Not rated'}
      </span>
    </div>
  );
}

function SaveStatus({ status }) {
  return (
    <span className="min-h-[18px] text-[12px] font-semibold" aria-live="polite" role="status">
      {status === 'saving' ? (
        <span className="text-[#5B5666]">Saving…</span>
      ) : status === 'saved' ? (
        <span className="bcw-saved inline-flex items-center gap-1 text-[#1F5A3D]">
          <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          Saved
        </span>
      ) : null}
    </span>
  );
}

function SavedListingCardTile({ card, index, active, status, onOpenDetails, onRatingChange, onNotesChange }) {
  const [thumbBad, setThumbBad] = useState(false);
  const [scanOk, setScanOk] = useState(false);
  // Don't say the same thing twice: a monogram card already shows the brokerage, so the line below is the place.
  const metaLine = scanOk ? [card.brokerage, card.locationLabel].filter(Boolean).join(' · ') : card.locationLabel;
  return (
    <article
      className="bcw-card bcw-enter flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white shadow-[0_1px_2px_rgba(26,26,46,0.04)]"
      data-active={active ? 'true' : 'false'}
      style={{ '--i': index }}
    >
      <button
        type="button"
        onClick={() => onOpenDetails(card.showcaseId)}
        aria-label={`Open details for ${card.realtorName}`}
        className="block w-full border-b border-[#E4DCD2] text-left"
      >
        <CardArt card={card} compact onUsable={setScanOk} />
      </button>

      <div className="bcw-body flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
        <div className="bcw-id min-w-0">
          <h2 className="truncate text-[16px] font-extrabold leading-6 text-[#1A1A2E]">{card.realtorName}</h2>
          {metaLine ? <p className="mt-0.5 truncate text-[14px] text-[#5B5666]">{metaLine}</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#E4DCD2] bg-[#FAF7F2] py-1 pl-1 pr-3 text-[14px] text-[#1A1A2E]">
              {card.listing.thumbnail_url && !thumbBad ? (
                <img
                  src={card.listing.thumbnail_url}
                  alt=""
                  loading="lazy"
                  onError={() => setThumbBad(true)}
                  className="h-6 w-6 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E4DCD2] text-[#5B5666]" aria-hidden="true">
                  <Home className="h-3.5 w-3.5" />
                </span>
              )}
              <span className="sr-only">Listing: </span>
              <span className="truncate font-semibold">{card.listingTitle}</span>
            </span>
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 text-[12px] text-[#5B5666]">
            <span className="rounded-full bg-[#F3EDE4] px-2 py-0.5 font-semibold text-[#1A1A2E]">{prettySource(card.source)}</span>
            <span>{formatSavedWhen(card.lastSeenAt || card.savedAt)}</span>
          </p>
        </div>

        <div className="bcw-rate border-t border-[#E4DCD2] pt-4">
          <p className={LABEL}>Your rating</p>
          <div className="mt-1">
            <StarRating value={card.rating || 0} name={card.realtorName} onChange={(rating) => onRatingChange(card.showcaseId, rating)} />
          </div>
        </div>

        <div className="bcw-notes">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`bcw-notes-${card.showcaseId}`} className={LABEL}>
              Private notes
            </label>
            <SaveStatus status={status} />
          </div>
          <textarea
            id={`bcw-notes-${card.showcaseId}`}
            value={card.notes || ''}
            onChange={(event) => onNotesChange(card.showcaseId, event.target.value)}
            placeholder="Loved their follow-up. Ask about off-market options…"
            rows={3}
            className="mt-1.5 min-h-[88px] w-full resize-y rounded-xl border border-[#E4DCD2] bg-[#FAF7F2] px-3 py-2 text-[16px] leading-6 text-[#1A1A2E] placeholder:text-[#6F6A78] focus:border-[#1A1A2E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/20 md:text-[14px]"
          />
          <p className="mt-1 text-[12px] text-[#5B5666]">Only you can see this.</p>
        </div>

        <button
          type="button"
          onClick={() => onOpenDetails(card.showcaseId)}
          aria-pressed={active}
          className={`${active ? BTN_INK : BTN_OUTLINE} bcw-cta mt-auto w-full`}
        >
          {active ? 'Showing details below' : 'See listings & details'}
        </button>
      </div>
    </article>
  );
}

function ListingRow({ showcase, badge }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#E4DCD2] bg-[#FAF7F2]">
      <div className="flex items-start gap-3 p-3">
        {showcase.thumbnail_url ? (
          <img src={showcase.thumbnail_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-[#E4DCD2] text-[#5B5666]" aria-hidden="true">
            <Home className="h-5 w-5" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-bold text-[#1A1A2E]">{showcase.title || 'Property'}</p>
              <p className="mt-0.5 truncate text-[12px] text-[#5B5666]">{showcase.address}</p>
            </div>
            {showcase.price ? <p className="shrink-0 text-[14px] font-bold text-[#1A1A2E]">{showcase.price}</p> : null}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {badge ? (
              <span className="inline-flex rounded-full bg-[#1A1A2E] px-2 py-0.5 text-[12px] font-semibold text-white">{badge}</span>
            ) : null}
            <span className="inline-flex rounded-full bg-[#F3EDE4] px-2 py-0.5 text-[12px] font-semibold text-[#5B5666]">{showcase.platform}</span>
          </div>
        </div>
      </div>
      {showcase.share_token || showcase.mls_link ? (
        <div className="flex flex-wrap gap-2 px-3 pb-3">
          {showcase.share_token ? (
            <Link to={buyerViewPath(showcase.share_token, { from: 'cards' })} className={`${BTN_INK} !min-h-9 !px-3 !text-[12px]`}>
              <Box className="h-3.5 w-3.5" />
              Open Buyer View
            </Link>
          ) : null}
          {showcase.mls_link ? (
            <a href={showcase.mls_link} target="_blank" rel="noopener noreferrer" className={`${BTN_OUTLINE} !min-h-9 !px-3 !text-[12px]`}>
              <ExternalLink className="h-3.5 w-3.5" />
              View on {showcase.platform}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="bcw-grid" data-view="grid" aria-busy="true" aria-label="Loading business cards">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white">
          <div className="bcw-shimmer aspect-[7/4] w-full" />
          <div className="space-y-3 p-5">
            <div className="bcw-shimmer h-5 w-2/3 rounded" />
            <div className="bcw-shimmer h-4 w-1/2 rounded" />
            <div className="bcw-shimmer h-20 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function BuyerBusinessCards() {
  const [activeShowcaseId, setActiveShowcaseId] = useState(null);
  const [exploreTab, setExploreTab] = useState('all');
  const [wallet, setWallet] = useState({ byListing: {} });
  const [view, setView] = useState('grid');
  const [sort, setSort] = useState('recent');
  const [query, setQuery] = useState('');
  const [saveStatus, setSaveStatus] = useState({});
  const timers = useRef({});
  const detailRef = useRef(null);

  const { data: user } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
  });

  const { data: buyerLeads = [], isLoading: leadsLoading } = useQuery({
    queryKey: ['buyer-card-wallet-leads', user?.email],
    queryFn: () => base44.entities.BuyerLead.filter({ email: user.email }, '-last_activity', 100),
    enabled: !!user?.email,
  });

  const uniqueLeads = useMemo(() => dedupeByShowcase(buyerLeads), [buyerLeads]);
  const showcaseIds = useMemo(() => uniqueLeads.map((lead) => lead.showcase_id), [uniqueLeads]);

  const { data: showcases = [] } = useQuery({
    queryKey: ['buyer-card-wallet-showcases', showcaseIds.join(',')],
    queryFn: () => base44.entities.Showcase.list('-created_date', 500),
    enabled: showcaseIds.length > 0,
  });

  const { data: allShowcases = [] } = useQuery({
    queryKey: ['buyer-card-all-showcases'],
    queryFn: () => base44.entities.Showcase.list('-created_date', 500),
    enabled: !!user?.email,
  });

  const buyerShowcases = useMemo(
    () => showcases.filter((showcase) => showcaseIds.includes(showcase.id)),
    [showcases, showcaseIds],
  );

  const mergedShowcases = useMemo(() => {
    const byId = new Map();
    [...allShowcases, ...buyerShowcases].forEach((showcase) => {
      if (showcase?.id) byId.set(showcase.id, showcase);
    });
    return Array.from(byId.values());
  }, [allShowcases, buyerShowcases]);

  useEffect(() => {
    if (!user) return;
    const synced = syncWalletFromBuyerLeads(user, uniqueLeads, buyerShowcases, loadBuyerCardWallet(user));
    setWallet(synced);
  }, [user, uniqueLeads, buyerShowcases]);

  const savedCards = useMemo(
    () => buildSavedListingCards(wallet, mergedShowcases, uniqueLeads),
    [wallet, mergedShowcases, uniqueLeads],
  );

  useEffect(() => {
    if (savedCards.length === 0) {
      setActiveShowcaseId(null);
      return;
    }
    if (!savedCards.some((card) => card.showcaseId === activeShowcaseId)) {
      setActiveShowcaseId(savedCards[0].showcaseId);
    }
  }, [savedCards, activeShowcaseId]);

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const activeCard = savedCards.find((card) => card.showcaseId === activeShowcaseId) || null;

  const visibleCards = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? savedCards.filter((card) =>
          [card.realtorName, card.brokerage, card.listingTitle, card.locationLabel, card.source]
            .filter(Boolean)
            .some((part) => String(part).toLowerCase().includes(needle)),
        )
      : savedCards;
    const sorted = [...filtered];
    if (sort === 'name') sorted.sort((a, b) => a.realtorName.localeCompare(b.realtorName));
    else if (sort === 'rating') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return sorted;
  }, [savedCards, query, sort]);

  const viewedShowcaseIds = useMemo(
    () => new Set(savedCards.map((card) => card.showcaseId)),
    [savedCards],
  );

  const realtorViewedListings = useMemo(() => {
    if (!activeCard) return [];
    return savedCards
      .filter((card) => card.realtorId === activeCard.realtorId)
      .map((card) => card.listing);
  }, [activeCard, savedCards]);

  const otherRealtorListings = useMemo(() => {
    if (!activeCard) return [];
    return getRealtorOtherListings(activeCard.realtorId, mergedShowcases, viewedShowcaseIds);
  }, [activeCard, mergedShowcases, viewedShowcaseIds]);

  const exploreTabs = useMemo(
    () => buildListingPlatformTabs(otherRealtorListings),
    [otherRealtorListings],
  );

  const filteredExploreListings = useMemo(
    () => filterShowcasesByPlatform(otherRealtorListings, exploreTab),
    [otherRealtorListings, exploreTab],
  );

  useEffect(() => {
    setExploreTab('all');
  }, [activeShowcaseId]);

  // Autosave is instant (localStorage); this only drives the visible "Saving… / Saved" cue.
  const flashSaved = useCallback((showcaseId, delay = 600) => {
    setSaveStatus((prev) => ({ ...prev, [showcaseId]: 'saving' }));
    clearTimeout(timers.current[showcaseId]);
    timers.current[showcaseId] = setTimeout(() => {
      setSaveStatus((prev) => ({ ...prev, [showcaseId]: 'saved' }));
    }, delay);
  }, []);

  const handleRatingChange = (showcaseId, rating) => {
    if (!user || !showcaseId) return;
    setWallet(updateListingCardEntry(user, showcaseId, { rating }));
    flashSaved(showcaseId, 250);
  };

  const handleNotesChange = (showcaseId, notes) => {
    if (!user || !showcaseId) return;
    setWallet(updateListingCardEntry(user, showcaseId, { notes }));
    flashSaved(showcaseId);
  };

  const openDetails = (showcaseId) => {
    setActiveShowcaseId(showcaseId);
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      detailRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }, 40);
  };

  const hasCards = savedCards.length > 0;
  const loading = leadsLoading && !hasCards;

  return (
    <div className="bcw">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-8 md:py-8">
        <header className="bcw-enter flex flex-wrap items-end justify-between gap-4" style={{ '--i': 0 }}>
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="mt-1 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4DCD2] bg-white text-[#1A1A2E] sm:inline-flex"
              aria-hidden="true"
            >
              <IdCard className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="flex items-center gap-3 text-[28px] font-extrabold leading-9 tracking-[-0.02em] text-[#1A1A2E]">
                Business cards
                {hasCards ? (
                  <span className="rounded-full bg-[#F3EDE4] px-2.5 py-0.5 text-[14px] font-bold leading-5 tracking-normal text-[#1A1A2E]" aria-label={`${savedCards.length} saved`}>
                    {savedCards.length}
                  </span>
                ) : null}
              </h1>
              <p className="mt-1 flex items-start gap-2 text-[14px] leading-6 text-[#5B5666]">
                <Lock className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Saved automatically when you open a shared listing. Your ratings and notes stay private to you.</span>
              </p>
            </div>
          </div>
        </header>

        {loading ? (
          <div className="mt-6"><LoadingGrid /></div>
        ) : !hasCards ? (
          <div className="bcw-enter mt-8 rounded-2xl border border-dashed border-[#CFC3B4] bg-white px-6 py-16 text-center" style={{ '--i': 1 }}>
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EDE4] text-[#1A1A2E]" aria-hidden="true">
              <IdCard className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-[20px] font-extrabold text-[#1A1A2E]">No business cards yet</h2>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-6 text-[#5B5666]">
              Open a listing your agent shared, or scan a QR code at an open house. Their business card lands here by itself.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/my-properties/collect" className={BTN_INK}>
                Browse homes
              </Link>
              <Link to="/my-properties/shared" className={BTN_OUTLINE}>
                See what your agent sent
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="bcw-enter mt-6 flex flex-wrap items-center gap-3" style={{ '--i': 1 }}>
              <div className="relative basis-full md:max-w-sm md:flex-1 md:basis-auto">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B5666]" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search agent or listing"
                  aria-label="Search business cards"
                  className="min-h-10 w-full rounded-full border border-[#E4DCD2] bg-white pl-10 pr-4 text-[16px] text-[#1A1A2E] placeholder:text-[#6F6A78] focus:border-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/20 md:text-[14px]"
                />
              </div>
              <label className="flex min-w-0 flex-1 items-center gap-2 text-[14px] text-[#5B5666] md:flex-none">
                <span className="sr-only md:not-sr-only">Sort</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  className="min-h-10 min-w-0 flex-1 rounded-full border border-[#E4DCD2] bg-white px-4 text-[14px] font-semibold text-[#1A1A2E] focus:border-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/20"
                >
                  {SORTS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-[14px] text-[#5B5666] md:ml-auto" role="status" aria-live="polite">
                {query.trim() ? `${visibleCards.length} of ${savedCards.length} cards` : ''}
              </p>
              <div className="ml-auto inline-flex rounded-full border border-[#E4DCD2] bg-white p-0.5 md:ml-0" role="group" aria-label="Layout">
                {[
                  { id: 'grid', label: 'Grid view', Icon: LayoutGrid },
                  { id: 'list', label: 'List view', Icon: ListIcon },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    aria-pressed={view === id}
                    onClick={() => setView(id)}
                    className={`inline-flex h-9 w-10 items-center justify-center rounded-full transition-colors duration-150 ${
                      view === id ? 'bg-[#1A1A2E] text-white' : 'text-[#5B5666] hover:bg-[#F3EDE4]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            {visibleCards.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-[#CFC3B4] bg-white px-6 py-12 text-center">
                <p className="text-[16px] font-bold text-[#1A1A2E]">No cards match “{query}”</p>
                <p className="mt-1 text-[14px] text-[#5B5666]">Try an agent name, a street or “QR code”.</p>
                <button type="button" onClick={() => setQuery('')} className={`${BTN_OUTLINE} mt-4`}>
                  <X className="h-4 w-4" />
                  Clear search
                </button>
              </div>
            ) : (
              <div className="bcw-grid mt-6" data-view={view}>
                {visibleCards.map((card, index) => (
                  <SavedListingCardTile
                    key={card.showcaseId}
                    card={card}
                    index={index + 2}
                    active={activeShowcaseId === card.showcaseId}
                    status={saveStatus[card.showcaseId]}
                    onOpenDetails={openDetails}
                    onRatingChange={handleRatingChange}
                    onNotesChange={handleNotesChange}
                  />
                ))}
              </div>
            )}

            {activeCard ? (
              <section ref={detailRef} id="bcw-detail" className="bcw-enter mt-10 scroll-mt-6 border-t border-[#E4DCD2] pt-8" aria-labelledby="bcw-detail-title">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1A1A2E] text-[16px] font-extrabold text-[#FAF7F2]" aria-hidden="true">
                      {activeCard.hasAgentName ? initialsOf(activeCard.realtorName) : <User className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0">
                      <h2 id="bcw-detail-title" className="truncate text-[20px] font-extrabold leading-7 text-[#1A1A2E]">{activeCard.realtorName}</h2>
                      <p className="truncate text-[14px] text-[#5B5666]">
                        {[activeCard.locationLabel, `Saved via ${prettySource(activeCard.source)}`, formatSavedWhen(activeCard.lastSeenAt || activeCard.savedAt)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                  {activeCard.businessCardUrl ? (
                    <a href={activeCard.businessCardUrl} target="_blank" rel="noopener noreferrer" className={BTN_OUTLINE}>
                      <ExternalLink className="h-4 w-4" />
                      Open full card
                    </a>
                  ) : null}
                </div>

                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#E4DCD2] bg-white p-5">
                    <div className="flex items-start gap-3">
                      <Eye className="mt-0.5 h-5 w-5 shrink-0 text-[#1A1A2E]" aria-hidden="true" />
                      <div>
                        <h3 className="text-[16px] font-bold text-[#1A1A2E]">Listings you&apos;ve seen</h3>
                        <p className="mt-0.5 text-[14px] text-[#5B5666]">From {activeCard.realtorName}</p>
                      </div>
                    </div>
                    <div className="mt-4 space-y-3">
                      {realtorViewedListings.map((listing) => (
                        <ListingRow
                          key={listing.id}
                          showcase={listing}
                          badge={listing.id === activeCard.showcaseId ? 'This card' : 'Also viewed'}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E4DCD2] bg-white p-5">
                    <div className="flex items-start gap-3">
                      <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[#1A1A2E]" aria-hidden="true" />
                      <div>
                        <h3 className="text-[16px] font-bold text-[#1A1A2E]">Explore more from this agent</h3>
                        <p className="mt-0.5 text-[14px] text-[#5B5666]">Listings you haven&apos;t opened yet</p>
                      </div>
                    </div>

                    {otherRealtorListings.length === 0 ? (
                      <p className="py-6 text-center text-[14px] text-[#5B5666]">
                        You&apos;ve seen all of this agent&apos;s listings available to you.
                      </p>
                    ) : (
                      <>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {exploreTabs.map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setExploreTab(tab.id)}
                              aria-pressed={exploreTab === tab.id}
                              className={`min-h-8 rounded-full border px-3 text-[14px] font-semibold transition-colors duration-150 ${
                                exploreTab === tab.id
                                  ? 'border-[#1A1A2E] bg-[#1A1A2E] text-white'
                                  : 'border-[#E4DCD2] bg-white text-[#5B5666] hover:bg-[#F3EDE4]'
                              }`}
                            >
                              {tab.label}
                              <span className="ml-1.5 text-[12px] opacity-80">{tab.count}</span>
                            </button>
                          ))}
                        </div>
                        <div className="mt-4 space-y-3">
                          {filteredExploreListings.map((listing) => (
                            <ListingRow key={listing.id} showcase={listing} badge="New to you" />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
