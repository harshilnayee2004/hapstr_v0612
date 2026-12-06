import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Trash2, BarChart2, Share2, Map, Camera, ChevronRight, ImagePlus } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { cleanListingText, listingDisplayTitle } from '@/lib/listingDetails';
import { daysOnMarketLabel } from '@/lib/listingMarket';
import { displayablePhotoUrl, ensureListingCoverUrl, resolveListingCoverUrl } from '@/lib/propertyPhotos';

const SWIPE_OPEN = -112;
const SWIPE_THRESHOLD = 48;

export default function ListingCard({
  sc,
  onAnalytics,
  onEdit,
  onDelete,
  onShare,
  onMap,
  onOpenHouse,
  openHouse,
  isDeleting,
  openHouseLoading,
}) {
  const marketLabel = daysOnMarketLabel(sc);
  const headline = listingDisplayTitle(sc);
  const address = cleanListingText(sc.address);
  const price = cleanListingText(sc.price);
  const showAddress = address && address !== headline;
  const dateAdded = sc.created_date
    ? new Date(sc.created_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';

  const directCover = resolveListingCoverUrl(sc);
  // Stored thumbnail that the browser cannot load → fall back to a fresh lookup.
  const [directFailed, setDirectFailed] = useState(false);
  useEffect(() => {
    setDirectFailed(false);
  }, [sc.id, directCover]);
  const needsLookup = Boolean(sc?.id) && (!directCover || directFailed);
  const { data: ensuredCover = '', isLoading: photosLoading, isFetching } = useQuery({
    queryKey: ['listing-cover-v4', sc.id, sc.mls_link, sc.address, sc.title, directFailed],
    queryFn: async () => {
      const url = await ensureListingCoverUrl(sc, { skipStored: directFailed });
      if (!url) throw new Error('no listing photo');
      return url;
    },
    enabled: needsLookup,
    staleTime: 10 * 60_000,
    // No automatic retry: the photo lookup service has a small request quota.
    retry: 0,
  });
  const rawCover = directFailed ? ensuredCover : directCover || ensuredCover;
  const coverUrl = displayablePhotoUrl(rawCover);
  const [coverFailed, setCoverFailed] = useState(false);
  useEffect(() => {
    setCoverFailed(false);
  }, [coverUrl]);
  const handleCoverError = () => {
    if (!directFailed && directCover) {
      setDirectFailed(true);
      return;
    }
    setCoverFailed(true);
  };
  const showPhoto = Boolean(coverUrl) && !coverFailed;
  const waitingForPhoto = !showPhoto && (photosLoading || isFetching);

  const openHouseLabel = openHouse?.status === 'active'
    ? 'Open house live'
    : openHouse?.status === 'ended'
      ? 'Open house ended'
      : 'Start open house';

  const openHouseTone = openHouse?.status === 'active'
    ? 'bg-teal-50 text-teal-800 ring-teal-100'
    : openHouse?.status === 'ended'
      ? 'bg-stone-100 text-stone-600 ring-stone-200'
      : 'bg-slate-100/80 text-slate-600 ring-slate-200/80';

  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const startOffset = useRef(0);
  const axisLock = useRef(null); // 'x' | 'y' | null

  // Swipe Edit/Delete is phone-only; desktop uses the inline icon buttons.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const closeOnDesktop = () => {
      if (mq.matches) {
        setOffset(0);
        setDragging(false);
      }
    };
    closeOnDesktop();
    mq.addEventListener('change', closeOnDesktop);
    return () => mq.removeEventListener('change', closeOnDesktop);
  }, []);

  const onPointerDown = (e) => {
    // Mouse / desktop: no swipe reveal — Edit & Delete sit inline on the card.
    if (e.pointerType === 'mouse') return;
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches) return;
    // Don't steal taps on inner buttons/links.
    if (e.target?.closest?.('button, a')) return;
    startX.current = e.clientX;
    startY.current = e.clientY;
    startOffset.current = offset;
    axisLock.current = null;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX.current;
    const dy = e.clientY - startY.current;
    if (!axisLock.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      axisLock.current = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (axisLock.current === 'y') {
        setDragging(false);
        return;
      }
    }
    if (axisLock.current !== 'x') return;
    const next = Math.min(0, Math.max(SWIPE_OPEN - 24, startOffset.current + dx));
    setOffset(next);
  };

  const endDrag = () => {
    if (!dragging && axisLock.current !== 'x') {
      axisLock.current = null;
      return;
    }
    setDragging(false);
    axisLock.current = null;
    setOffset((prev) => (prev < -SWIPE_THRESHOLD ? SWIPE_OPEN : 0));
  };

  const closeSwipe = () => setOffset(0);

  return (
    <div className="relative overflow-hidden rounded-[22px] bg-[#E8EEF4] sm:overflow-visible sm:bg-transparent">
      {/* Reveal actions — phone swipe only */}
      <div className="absolute inset-y-0 right-0 flex w-[7.25rem] items-center gap-1.5 p-2 sm:hidden">
        <button
          type="button"
          onClick={() => {
            closeSwipe();
            onEdit(sc);
          }}
          className="flex h-full flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-[#D6E4F0] text-[#1E3A5F] shadow-sm"
          aria-label="Edit listing"
        >
          <Pencil className="h-4 w-4" />
          <span className="text-[10px] font-semibold">Edit</span>
        </button>
        <button
          type="button"
          disabled={isDeleting}
          onClick={() => {
            closeSwipe();
            onDelete(sc);
          }}
          className="flex h-full flex-1 flex-col items-center justify-center gap-1 rounded-2xl bg-[#F2D6DC] text-[#7A2E3D] shadow-sm disabled:opacity-50"
          aria-label="Delete listing"
        >
          <Trash2 className="h-4 w-4" />
          <span className="text-[10px] font-semibold">Delete</span>
        </button>
      </div>

      <article
        className="relative touch-pan-y rounded-[22px] border border-[#D7DEE7] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        style={{
          transform: `translate3d(${offset}px,0,0)`,
          transition: dragging ? 'none' : 'transform 180ms ease-out',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="flex gap-3.5 p-3.5 sm:gap-4 sm:p-4">
          <button
            type="button"
            onClick={() => (showPhoto ? onAnalytics(sc) : onEdit(sc))}
            className="relative h-[96px] w-[96px] shrink-0 overflow-hidden rounded-2xl border border-[#D7DEE7] bg-[#EEF2F7] sm:h-[108px] sm:w-[108px]"
            aria-label={showPhoto ? 'Open listing' : 'Add property photo'}
          >
            {showPhoto ? (
              <img
                src={coverUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                draggable={false}
                loading="lazy"
                onError={handleCoverError}
              />
            ) : waitingForPhoto ? (
              <div className="flex h-full w-full animate-pulse items-center justify-center bg-[#E2E8F0]" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-b from-[#F8FAFC] to-[#E8EEF4] px-2 text-center">
                <ImagePlus className="h-5 w-5 text-slate-400" />
                <span className="text-[10px] font-semibold leading-tight text-slate-500">Add photo</span>
                <HapstrLogo height={14} variant="ink" />
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1">
            <button type="button" onClick={() => onAnalytics(sc)} className="w-full text-left">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold tracking-tight text-slate-900 sm:text-[16px]">
                    {headline}
                  </p>
                  {showAddress ? (
                    <p className="mt-0.5 truncate text-[12px] text-slate-500">{address}</p>
                  ) : null}
                </div>
                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
              </div>
              {price ? (
                <p className="mt-1 text-[14px] font-bold tabular-nums text-slate-900">{price}</p>
              ) : null}
            </button>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenHouse?.(sc)}
                disabled={openHouseLoading}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset disabled:opacity-50 ${openHouseTone}`}
              >
                <Camera className="h-3 w-3" />
                {openHouseLabel}
              </button>
              {marketLabel ? (
                <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-inset ring-[#E2E8F0]">
                  {marketLabel}
                </span>
              ) : null}
              <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-inset ring-[#E2E8F0]">
                Added {dateAdded}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-0.5">
              <IconBtn label="Share" text="Share" onClick={() => onShare(sc)}>
                <Share2 className="h-3.5 w-3.5" />
              </IconBtn>
              <IconBtn
                label={sc.lat && sc.lng ? '3D Map' : 'Add map pin in Edit first'}
                text="3D map"
                onClick={() => onMap(sc)}
              >
                <Map className="h-3.5 w-3.5" />
              </IconBtn>
              <IconBtn label="Analytics" text="Insights" onClick={() => onAnalytics(sc)}>
                <BarChart2 className="h-3.5 w-3.5" />
              </IconBtn>
              <IconBtn label="Edit" onClick={() => onEdit(sc)} className="ml-auto hidden sm:inline-flex">
                <Pencil className="h-3.5 w-3.5" />
              </IconBtn>
              <IconBtn
                label="Delete"
                onClick={() => onDelete(sc)}
                disabled={isDeleting}
                className="hidden text-[#9B4458] hover:bg-[#F8E8EC] sm:inline-flex"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </IconBtn>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

function IconBtn({ children, label, text, onClick, disabled, className = '' }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`tap44 inline-flex items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-[#EEF2F7] hover:text-slate-800 disabled:opacity-30 ${text ? 'h-11 min-w-[44px] gap-1 px-1.5 text-[12px] font-medium' : 'h-11 w-11 sm:h-8 sm:w-8'} ${className}`}
    >
      {children}
      {text ? <span>{text}</span> : null}
    </button>
  );
}
