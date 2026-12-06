import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link2, Plus, Loader2, BookmarkCheck, User, Store } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import UploadPropertyModal from '@/components/showcase/UploadPropertyModal';
import CollectedListingCard from '@/components/buyer/CollectedListingCard';
import BuyingCostReportModal from '@/components/buyer/BuyingCostReportModal';
import MortgageComparisonModal from '@/components/buyer/MortgageComparisonModal';
import MarketplaceBrowser from '@/components/buyer/MarketplaceBrowser';
import ListingNotePopup from '@/components/buyer/ListingNotePopup';
import { startOpenHouseFromCollected, DEFAULT_VISIT_STATUS } from '@/lib/buyerCollectVisit';
import { saveOpenHouseCalendarEvent } from '@/lib/buyerCalendar';
import {
  fallbackListingTitle,
  loadCollectedListings,
  normalizeListingUrl,
  saveCollectedListings,
} from '@/lib/buyerCollectedListings';

export default function CollectListings() {
  const { data: user } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
  });

  const [urlInput, setUrlInput] = useState('');
  const [sourceType, setSourceType] = useState('online_link');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([]);
  const [collecting, setCollecting] = useState(false);
  const [showNotePopup, setShowNotePopup] = useState(false);
  const [buyerViewUrl, setBuyerViewUrl] = useState(null);
  const [affordabilityItem, setAffordabilityItem] = useState(null);
  const [mortgageItem, setMortgageItem] = useState(null);
  const [startingVisitId, setStartingVisitId] = useState(null);
  const [savingEventId, setSavingEventId] = useState(null);
  const [view, setView] = useState('collect');
  const navigate = useNavigate();
  const storageKey = useMemo(() => user?.id || user?.email || 'anonymous', [user?.id, user?.email]);

  useEffect(() => {
    setItems(loadCollectedListings(user));
  }, [storageKey]);

  // Reopen the mortgage comparison after a guest logs back in.
  useEffect(() => {
    if (!user) return;
    let pending;
    try { pending = sessionStorage.getItem('hapstr_pending_mortgage'); } catch { pending = null; }
    if (!pending) return;
    try { sessionStorage.removeItem('hapstr_pending_mortgage'); } catch {}
    const target = items.find((it) => it.id === pending);
    if (target) setMortgageItem(target);
  }, [user, items]);

  const persist = (next) => {
    setItems(next);
    saveCollectedListings(user, next);
  };

  const handleCollect = async () => {
    const normalized = normalizeListingUrl(urlInput);
    if (!normalized) {
      toast({
        title: 'Invalid URL',
        description: 'Please paste a valid listing link.',
        variant: 'destructive',
      });
      return;
    }

    if (items.some((item) => item.url === normalized)) {
      toast({ title: 'Already collected', description: 'This listing is already in your shortlist.' });
      return;
    }

    setCollecting(true);
    try {
      let meta = null;
      try {
        const res = await base44.functions.invoke('fetchListingMeta', { url: normalized });
        meta = res?.data || null;
      } catch {
        // fallback to URL-only entry if parser fails for any site
      }

      const nextItem = {
        id: `collected-${Date.now()}`,
        url: normalized,
        source: (() => {
          try { return new URL(normalized).hostname.replace('www.', ''); } catch { return 'website'; }
        })(),
        source_type: sourceType,
        title: meta?.title || fallbackListingTitle(normalized),
        address: meta?.address || '',
        price: meta?.price || '',
        beds: meta?.beds ?? null,
        baths: meta?.baths ?? null,
        sqft: meta?.sqft ?? null,
        image_url: meta?.cover_image || meta?.images?.[0] || '',
        property_type: meta?.property_type || '',
        realtor_name: meta?.realtor_name || '',
        realtor_photo_url: meta?.realtor_photo_url || '',
        realtor_email: meta?.realtor_email || '',
        realtor_phone: meta?.realtor_phone || '',
        realtor_license_info: meta?.realtor_license_info || '',
        open_house_events: Array.isArray(meta?.open_house_events) ? meta.open_house_events : [],
        last_sold_price: meta?.last_sold_price ?? null,
        last_sold_date: meta?.last_sold_date ?? null,
        annual_property_tax: meta?.annual_property_tax ?? null,
        notes: notes.trim(),
        liked: false,
        visit_status: DEFAULT_VISIT_STATUS,
        collected_at: new Date().toISOString(),
      };

      const next = [nextItem, ...items].slice(0, 100);
      persist(next);
      setUrlInput('');
      setNotes('');
      toast({
        title: 'Added to shortlist',
        description: 'Listing collected. Keep adding links to build your centralized shortlist.',
      });
    } finally {
      setCollecting(false);
    }
  };

  const handleRemove = (id) => {
    persist(items.filter((item) => item.id !== id));
  };

  const handleBuyerView = (item) => {
    setBuyerViewUrl(item.url);
  };

  const updateItem = (id, patch) => {
    const next = items.map((it) => (it.id === id ? { ...it, ...patch } : it));
    persist(next);
  };

  // A listing that has an active open-house tour lives on the "Open houses" tab
  // (the tour record is already surfaced there via listOpenHouseTours), so keep
  // the Collect grid focused on homes yet to be visited.
  const hasActiveTour = (item) => Boolean(item.open_house_token);
  const collectable = items.filter((item) => !hasActiveTour(item));

  const handleStatusChange = (id, status) => {
    updateItem(id, { visit_status: status });
  };

  const handleSaveOpenHouseDate = async (item, ev) => {
    const evIndex = Array.isArray(item.open_house_events) ? item.open_house_events.indexOf(ev) : 0;
    const key = `${item.id}-${evIndex}`;
    setSavingEventId(key);
    try {
      await saveOpenHouseCalendarEvent({
        listing_id: item.id,
        listing_title: item.title || 'Open house',
        listing_address: item.address || '',
        listing_url: item.url || '',
        realtor_name: item.realtor_name || '',
        realtor_phone: item.realtor_phone || '',
        open_house_date: ev.date || new Date().toISOString().slice(0, 10),
        start_time: ev.start_time || '',
        end_time: ev.end_time || '',
        summary: ev.summary || '',
        status: 'interested',
      });
      toast({ title: 'Saved to Calendar', description: 'Open house added to your Hapstr Calendar.' });
    } catch (err) {
      toast({ title: 'Could not save', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setSavingEventId(null);
    }
  };

  const handlePlanVisit = async (item) => {
    setStartingVisitId(item.id);
    try {
      const { shareToken, openHouseId, showcaseId } = await startOpenHouseFromCollected(item);
      const plannedDate = Array.isArray(item.open_house_events) && item.open_house_events[0]?.date
        ? item.open_house_events[0].date
        : '';
      updateItem(item.id, {
        open_house_token: shareToken,
        open_house_id: openHouseId,
        showcase_id: showcaseId,
        visit_stage: 'planned',
        visit_status: 'booked',
        planned_at: new Date().toISOString(),
        ...(plannedDate ? { planned_date: plannedDate } : {}),
      });
      toast({
        title: 'Visit planned',
        description: 'Find it under Open houses → My planned visits.',
      });
      navigate('/my-properties/open-houses');
    } catch (err) {
      toast({
        title: 'Could not plan visit',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setStartingVisitId(null);
    }
  };

  const handleCollectShowcase = (showcase, url) => {
    if (items.some((item) => item.url === url)) {
      toast({ title: 'Already collected', description: 'This listing is already in your shortlist.' });
      return;
    }
    const nextItem = {
      id: `marketplace-${showcase.id}-${Date.now()}`,
      url,
      source: 'Hapstr Marketplace',
      source_type: 'marketplace',
      title: showcase.title || 'Marketplace listing',
      address: showcase.address || '',
      price: showcase.price ? String(showcase.price) : '',
      beds: showcase.beds ?? null,
      baths: showcase.baths ?? null,
      sqft: showcase.sqft ?? null,
      image_url: showcase.thumbnail_url || '',
      notes: '',
      liked: false,
      visit_status: DEFAULT_VISIT_STATUS,
      collected_at: new Date().toISOString(),
    };
    persist([nextItem, ...items].slice(0, 100));
    toast({
      title: 'Added to shortlist',
      description: 'Marketplace listing collected — start a visit or run the affordability report.',
    });
  };

  const handleMortgageLogin = (itm) => {
    try { sessionStorage.setItem('hapstr_pending_mortgage', itm?.id || ''); } catch {}
    base44.auth.redirectToLogin('/my-properties/collect');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6 md:px-8 md:py-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-[13px] font-semibold text-slate-400">Buyer</p>
          <h1 className="text-[28px] font-bold tracking-tight text-slate-900">Browse homes</h1>
          <p className="mt-1.5 max-w-xl text-[15px] leading-snug text-slate-500">
            Browse listings or paste a link. Save favorites into one shortlist.
          </p>
        </div>
        <Link
          to={user ? '/my-properties/dashboard' : '/login'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800"
          aria-label={user ? 'My account' : 'Sign in'}
        >
          <User className="h-4 w-4 shrink-0" />
        </Link>
      </div>

      <div className="inline-flex gap-1 rounded-full border border-black/[0.06] bg-white p-1">
        {[
          { id: 'collect', label: 'Save link', icon: Link2 },
          { id: 'marketplace', label: 'Browse', icon: Store },
        ].map((opt) => {
          const active = view === opt.id;
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setView(opt.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${
                active ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {opt.label}
            </button>
          );
        })}
      </div>

      {view === 'collect' ? (
      <div className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5 space-y-3">
        <label htmlFor="collect-url" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Listing URL
        </label>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'online_link', label: 'From a link' },
            { id: 'shared_by_realtor', label: 'From my realtor' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSourceType(opt.id)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                sourceType === opt.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-500 hover:text-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              id="collect-url"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!collecting) handleCollect();
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text') || '';
                if (pasted.trim()) setShowNotePopup(true);
              }}
              placeholder="Paste Zillow, Realtor, Redfin, MLS, or any property URL"
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-secondary/20 border border-border/60 rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <button
            type="button"
            onClick={handleCollect}
            disabled={collecting}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-black disabled:opacity-50"
          >
            {collecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Collect
          </button>
        </div>
      </div>
      ) : (
        <MarketplaceBrowser
          collectedUrls={items.map((it) => it.url)}
          onCollect={handleCollectShowcase}
        />
      )}

      {collectable.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 bg-secondary/10 py-14 text-center">
          <BookmarkCheck className="w-8 h-8 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">
            {items.length > 0 ? 'Planned and visited homes are under Open houses' : 'No collected listings yet'}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {items.length > 0
              ? "Homes you've toured live under the Open houses tab."
              : 'Paste your first URL above to start your shortlist.'}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {collectable.map((item) => (
            <CollectedListingCard
              key={item.id}
              item={item}
              onRemove={handleRemove}
              onStatusChange={handleStatusChange}
              onPlanVisit={handlePlanVisit}
              onBuyerView={handleBuyerView}
              onAffordability={setAffordabilityItem}
              onMortgageCompare={setMortgageItem}
              onSaveOpenHouseDate={handleSaveOpenHouseDate}
              savingEventId={savingEventId}
              starting={startingVisitId === item.id}
            />
          ))}
        </div>
      )}

      {buyerViewUrl ? (
        <UploadPropertyModal
          initialListingUrl={buyerViewUrl}
          onClose={() => setBuyerViewUrl(null)}
        />
      ) : null}

      <ListingNotePopup
        open={showNotePopup}
        initialValue={notes}
        onClose={() => setShowNotePopup(false)}
        onSave={(value) => {
          setNotes(value);
          setShowNotePopup(false);
        }}
      />

      <BuyingCostReportModal
        open={Boolean(affordabilityItem)}
        item={affordabilityItem}
        onClose={() => setAffordabilityItem(null)}
      />

      <MortgageComparisonModal
        open={Boolean(mortgageItem)}
        item={mortgageItem}
        onClose={() => setMortgageItem(null)}
        user={user}
        onRequestLogin={handleMortgageLogin}
      />
    </div>
  );
}