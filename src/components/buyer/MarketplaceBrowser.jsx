import { useEffect, useState } from 'react';
import { Building2, ExternalLink, Loader2, MapPin, Plus, Check, ImageOff } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';

const PHOTO_CACHE_PREFIX = 'mp-photo:';

function isExternalListingUrl(url) {
  return /^https?:\/\//i.test(url || '') && !/hapstr|base44|\/open-house\//i.test(url || '');
}

function normalizeListingUrl(url) {
  try {
    const x = new URL(url);
    return x.hostname.replace('www.', '') + x.pathname.replace(/\/$/, '');
  } catch {
    return url;
  }
}

/** Keep only real realtor-published listings with an external MLS source, deduped by link. */
function filterLiveListings(rows) {
  const live = (rows || []).filter(
    (r) => isExternalListingUrl(r.mls_link) && r.created_by_id && r.created_by_id !== 'anonymous',
  );
  const seen = new Set();
  const dedup = [];
  for (const r of live) {
    const key = normalizeListingUrl(r.mls_link);
    if (seen.has(key)) continue;
    seen.add(key);
    dedup.push(r);
  }
  return dedup;
}

function getCachedPhoto(showcaseId) {
  try {
    return localStorage.getItem(`${PHOTO_CACHE_PREFIX}${showcaseId}`) || null;
  } catch {
    return null;
  }
}

function setCachedPhoto(showcaseId, url) {
  try {
    if (url) localStorage.setItem(`${PHOTO_CACHE_PREFIX}${showcaseId}`, url);
  } catch {
    // ignore
  }
}

function specChip(value, suffix) {
  if (value == null || value === '') return null;
  return (
    <span className="px-2 py-0.5 rounded-full bg-secondary text-foreground">
      {value}
      {suffix ? ` ${suffix}` : ''}
    </span>
  );
}

function ListingCard({ showcase, photo, photoLoading, collected, onCollect }) {
  const [busy, setBusy] = useState(false);
  const price = showcase.price ? String(showcase.price) : '';
  const href = showcase.mls_link || '#';

  const handle = async (e) => {
    e.stopPropagation();
    e.preventDefault();
    setBusy(true);
    try {
      await onCollect(showcase);
    } finally {
      setBusy(false);
    }
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="rounded-2xl border border-border/60 bg-card overflow-hidden flex flex-col text-left hover:border-primary/50 hover:shadow-sm transition-all group"
    >
      <div className="relative h-40 w-full bg-secondary/30">
        {photo ? (
          <img
            src={photo}
            alt={showcase.title}
            className="w-full h-full object-cover"
            loading="lazy"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        ) : photoLoading ? (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/50">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
            <ImageOff className="w-7 h-7" />
          </div>
        )}
        {price ? (
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[11px] font-semibold backdrop-blur">
            {price}
          </span>
        ) : null}
        <span className="absolute top-2 right-2 px-1.5 py-1 rounded-full bg-black/45 text-white/90 backdrop-blur opacity-0 group-hover:opacity-100 transition-opacity">
          <ExternalLink className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="p-3 flex-1 flex flex-col gap-2">
        <p className="text-sm font-semibold text-foreground line-clamp-1">{showcase.title}</p>
        {showcase.address ? (
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 line-clamp-1">
            <MapPin className="w-3 h-3 shrink-0" />
            {showcase.address}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {specChip(showcase.beds, 'bd')}
          {specChip(showcase.baths, 'ba')}
          {specChip(showcase.sqft ? Number(showcase.sqft).toLocaleString() : null, 'sqft')}
          {showcase.property_type ? specChip(showcase.property_type) : null}
        </div>
        {showcase.realtor_name ? (
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
            <Building2 className="w-3 h-3 shrink-0" />
            {showcase.realtor_name}
          </p>
        ) : null}
        <button
          type="button"
          onClick={handle}
          disabled={busy || collected}
          className="mt-auto w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
          style={
            collected
              ? { background: 'hsl(var(--secondary))', color: 'hsl(var(--secondary-foreground))' }
              : { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
          }
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : collected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {collected ? 'Collected' : 'Collect'}
        </button>
      </div>
    </a>
  );
}

/**
 * Browse real realtor-published MLS listings (live Showcases only) and collect
 * them into the buyer's shortlist. Real cover photos are pulled from each
 * listing URL on first view and cached locally.
 */
export default function MarketplaceBrowser({ collectedUrls, onCollect }) {
  const [listings, setListings] = useState([]);
  const [photos, setPhotos] = useState({});
  const [photoLoading, setPhotoLoading] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const rows = await base44.entities.Showcase.filter({ status: 'active' }, '-created_date', 80);
        if (cancelled) return;
        const live = filterLiveListings(rows);
        setListings(live);

        // Resolve photos: use stored thumbnail, else cached, else lazy-fetch from listing URL.
        const initial = {};
        for (const sc of live) {
          if (sc.thumbnail_url) {
            initial[sc.id] = sc.thumbnail_url;
          } else {
            const cached = getCachedPhoto(sc.id);
            if (cached) initial[sc.id] = cached;
          }
        }
        if (!cancelled) setPhotos(initial);
        // Render the grid now; each unresolved card shows its own photo spinner.
        if (!cancelled) setLoading(false);

        // Lazy-fetch missing photos one at a time to limit LLM load.
        for (const sc of live) {
          if (initial[sc.id]) continue;
          if (cancelled) break;
          if (typeof setPhotoLoading === 'function') {
            setPhotoLoading((prev) => ({ ...prev, [sc.id]: true }));
          }
          try {
            const res = await base44.functions.invoke('fetchListingMeta', { url: sc.mls_link });
            const meta = res?.data || null;
            const cover = meta?.cover_image || meta?.images?.[0] || null;
            if (cover) {
              setCachedPhoto(sc.id, cover);
              if (!cancelled) setPhotos((prev) => ({ ...prev, [sc.id]: cover }));
            }
          } catch {
            // best-effort — card stays on the no-photo state
          } finally {
            if (!cancelled) setPhotoLoading((prev) => ({ ...prev, [sc.id]: false }));
          }
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Could not load marketplace listings');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-secondary/10 py-12 text-center">
        <p className="text-sm font-medium text-foreground">{error}</p>
        <p className="text-xs text-muted-foreground mt-1">Please try again in a moment.</p>
      </div>
    );
  }

  const visible = listings.filter((sc) => !collectedUrls.includes(sc.mls_link));

  if (!visible.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-secondary/10 py-12 text-center">
        <Building2 className="w-8 h-8 mx-auto text-muted-foreground/50 mb-3" />
        <p className="text-sm font-medium text-foreground">
          {listings.length ? "You've collected every available listing" : "No live marketplace listings yet"}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {listings.length ? "They now live in your Collect shortlist." : "Realtor-published listings will appear here once added."}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs text-muted-foreground mb-3">{visible.length} live listings</p>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {visible.map((sc) => {
          const url = sc.mls_link;
          return (
            <ListingCard
              key={sc.id}
              showcase={sc}
              photo={photos[sc.id]}
              photoLoading={photoLoading[sc.id]}
              collected={collectedUrls.includes(url)}
              onCollect={() => onCollect(sc, url)}
            />
          );
        })}
      </div>
    </div>
  );
}