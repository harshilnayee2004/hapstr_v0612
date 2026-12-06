import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Search, History, Plus, ArrowRight } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import HapstrLogo from '@/components/brand/HapstrLogo';
import UploadPropertyModal from '../components/showcase/UploadPropertyModal';
import ShareModal from '../components/showcase/ShareModal';
import OpenHouseShareModal from '../components/openhouse/OpenHouseShareModal';
import ListingAnalyticsModal from '../components/buyer/ListingAnalyticsModal';
import BuyerProfilePanel from '@/components/buyer/BuyerProfilePanel';
import ListingMapModal from '../components/listings/ListingMapModal';
import ListingsHeader from '../components/listings/ListingsHeader';
import ListingCard from '../components/listings/ListingCard';
import LoadError from '@/components/ds/LoadError';
import {
  useWorkspaceShowcases,
  useWorkspaceBuyerLeads,
} from '@/hooks/useWorkspaceData';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import { useAuth } from '@/lib/AuthContext';
import { ensureGuestClaim } from '@/lib/guestClaim';
import { loginHrefForBuyerLeads, hasUploadQuery } from '@/lib/realtorUploadNav';
import { ensureActiveOpenHouse } from '@/lib/openHouseApi';
import { recordListingUrl } from '@/lib/listingHistory';
import { listingDisplayTitle } from '@/lib/listingDetails';

export default function Listings() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDemo } = useWorkspaceMode();
  const { isAuthenticated, isGuest, refreshGuestClaim } = useAuth();
  const [search, setSearch] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const [analyticsTarget, setAnalyticsTarget] = useState(null);
  const [selectedBuyer, setSelectedBuyer] = useState(null);
  const [mapTarget, setMapTarget] = useState(null);
  const [openHouseTarget, setOpenHouseTarget] = useState(null);
  const [openHouseLoadingId, setOpenHouseLoadingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [savingHistory, setSavingHistory] = useState(false);
  const qc = useQueryClient();

  const { data: showcases = [], isLoading, isError: showcasesError = false, refetch: refetchShowcases, usingMockData = false } = useWorkspaceShowcases();
  const { data: allBuyerLeads = [] } = useWorkspaceBuyerLeads();
  /** Sample workspace should feel empty until the realtor chooses to add a home. */
  const liveShowcases = usingMockData ? [] : showcases;
  /** Daisy fix: a failed load is an error, never the 'add your first home' empty state. */
  const loadFailed = !isLoading && showcasesError && !usingMockData;
  const needsFirstListing = !isLoading && !loadFailed && (usingMockData || showcases.length === 0);

  const { data: openHouses = [] } = useQuery({
    queryKey: ['listings-open-houses'],
    queryFn: () => base44.entities.OpenHouse.list('-created_date', 500),
    enabled: !isDemo && !usingMockData,
  });

  const openHouseByShowcase = useMemo(() => {
    const map = {};
    for (const oh of openHouses) {
      const sid = oh.showcase_id;
      if (!sid) continue;
      const prev = map[sid];
      if (!prev) {
        map[sid] = oh;
        continue;
      }
      // Prefer an active tour for the badge; otherwise newest record.
      if (oh.status === 'active' && prev.status !== 'active') {
        map[sid] = oh;
        continue;
      }
      if (oh.status === prev.status && new Date(oh.created_date) > new Date(prev.created_date)) {
        map[sid] = oh;
      }
    }
    return map;
  }, [openHouses]);

  useEffect(() => {
    if (isDemo || isAuthenticated) return;
    ensureGuestClaim();
    refreshGuestClaim?.();
  }, [isDemo, isAuthenticated, refreshGuestClaim]);

  const handleUploadClick = () => {
    if (isDemo) {
      ensureGuestClaim();
      refreshGuestClaim?.();
      navigate('/app/listings?upload=1');
      return;
    }
    setShowUpload(true);
  };

  useEffect(() => {
    if (isDemo) return;
    const fromState = Boolean(location.state?.openUpload);
    const fromQuery = hasUploadQuery(searchParams);
    if (!fromState && !fromQuery) return;

    setShowUpload(true);

    if (fromQuery) {
      const next = new URLSearchParams(searchParams);
      next.delete('upload');
      setSearchParams(next, { replace: true });
    }
    if (fromState) {
      window.history.replaceState({}, document.title);
    }
  }, [isDemo, location.state?.openUpload, searchParams, setSearchParams]);

  const handleDelete = async (sc) => {
    if (isGuest) {
      toast({
        title: 'Sign in to manage listings',
        description: 'Guest listings are create-only until you sign in.',
      });
      navigate(loginHrefForBuyerLeads());
      return;
    }
    if (isDemo || usingMockData) {
      toast({
        title: 'Demo workspace',
        description: 'Create your workspace to manage real listings.',
      });
      return;
    }
    if (deletingId || !confirm(`Delete "${listingDisplayTitle(sc)}"?`)) return;
    setDeletingId(sc.id);
    const refreshListings = async () => {
      await qc.cancelQueries({ queryKey: ['showcases'] });
      qc.setQueriesData({ queryKey: ['showcases'] }, (rows) => (
        Array.isArray(rows) ? rows.filter((row) => row.id !== sc.id) : rows
      ));
      await qc.invalidateQueries({ queryKey: ['showcases'] });
    };
    try {
      await base44.entities.Showcase.delete(sc.id);
      await refreshListings();
    } catch (err) {
      const status = err?.status || err?.response?.status;
      const alreadyDeleted = status === 404 || (
        !status && err?.message === `Entity Showcase with ID ${sc.id} not found`
      );
      if (alreadyDeleted) {
        await refreshListings();
        toast({ title: 'Listing already removed', description: 'Your listings have been refreshed.' });
      } else {
        toast({
          title: 'Could not delete listing',
          description: err?.message || 'Please try again.',
          variant: 'destructive',
        });
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleEdit = (sc) => {
    if (isGuest) {
      toast({
        title: 'Sign in to edit',
        description: 'Guest listings cannot be edited until you claim them.',
      });
      navigate(loginHrefForBuyerLeads());
      return;
    }
    setEditTarget(sc);
  };

  const handleMap = (sc) => {
    if (!sc.lat || !sc.lng) {
      toast({
        title: 'No map pin yet',
        description: 'Open Edit and place the home on the 3D map, then try again.',
      });
      return;
    }
    const fresh = showcases.find((item) => item.id === sc.id) || sc;
    setMapTarget(fresh);
  };

  const handleOpenHouse = async (sc) => {
    if (isDemo || usingMockData) {
      toast({
        title: 'Demo workspace',
        description: 'Create your workspace to host a real open house photo wall.',
      });
      return;
    }
    setOpenHouseLoadingId(sc.id);
    try {
      const openHouse = await ensureActiveOpenHouse(sc);
      setOpenHouseTarget({ openHouse, showcase: sc });
    } catch (err) {
      toast({
        title: 'Could not create open house',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setOpenHouseLoadingId(null);
    }
  };

  const handleSaveHistory = async () => {
    if (isDemo || usingMockData) {
      toast({
        title: 'Demo workspace',
        description: 'Create your workspace to save real listing history.',
      });
      return;
    }
    const eligible = showcases.filter((sc) => sc.mls_link || sc.share_token);
    if (eligible.length === 0) {
      toast({
        title: 'No listings to save',
        description: 'Add a listing URL first to record history.',
      });
      return;
    }
    setSavingHistory(true);
    await Promise.all(eligible.map((sc) =>
      recordListingUrl({
        url: sc.mls_link || (sc.share_token ? `${window.location.origin}/view/${sc.share_token}` : ''),
        source: 'pasted_url',
        showcaseId: sc.id,
        showcaseToken: sc.share_token || '',
      })
    ));
    setSavingHistory(false);
    toast({
      title: 'Listing history saved',
      description: `${eligible.length} listing${eligible.length === 1 ? '' : 's'} recorded to your history.`,
    });
  };

  const filtered = liveShowcases.filter((s) =>
    !search
    || s.title?.toLowerCase().includes(search.toLowerCase())
    || s.address?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 md:px-8 md:py-7">
      <ListingsHeader
        showcases={liveShowcases}
        allBuyerLeads={usingMockData ? [] : allBuyerLeads}
        onUpload={handleUploadClick}
        showStats={!loadFailed}
      />

      {loadFailed ? (
        <LoadError
          title="Couldn't load your homes"
          onRetry={() => refetchShowcases?.()}
        />
      ) : null}

      {needsFirstListing ? (
        <section className="relative overflow-hidden rounded-[28px] border border-black/[0.06] bg-white px-6 py-14 text-center shadow-sm shadow-black/[0.03] sm:px-10 sm:py-16">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              background:
                'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(26,26,46,0.06), transparent 70%)',
            }}
          />
          <div className="relative mx-auto max-w-md">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6F1EA]">
              <HapstrLogo height={28} variant="ink" />
            </div>
            <h2 className="mt-5 text-[24px] font-bold tracking-tight text-slate-900">
              Add your first home
            </h2>
            <p className="mt-2 text-[15px] leading-snug text-slate-500">
              When you are ready, start a listing. We will walk you through your card, home details,
              and an optional 3D model — one step at a time.
            </p>
            <button
              type="button"
              onClick={handleUploadClick}
              className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-slate-900 px-6 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-black"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              Add a home
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-3 text-[12px] text-slate-500">
              Takes a few minutes. You can stop anytime.
            </p>
          </div>
        </section>
      ) : null}

      {!needsFirstListing && !loadFailed ? (
      <div className="flex items-center gap-3">
        <div className="relative min-w-0 flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search properties..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-card border border-border rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <button
          type="button"
          onClick={handleSaveHistory}
          disabled={savingHistory}
          title="Record every listing link in your Listing link history"
          aria-label="Save all listing links to history"
          className="tap44 flex min-h-[44px] items-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground border border-border rounded-xl text-sm font-medium hover:bg-secondary/80 transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          <History className="w-4 h-4" />
          {savingHistory ? 'Saving…' : (<><span className="hidden sm:inline">Save all links to history</span><span className="sm:hidden">Save links</span></>)}
        </button>
      </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="h-[132px] animate-pulse rounded-[22px] border border-black/[0.06] bg-white" />
          ))}
        </div>
      ) : (needsFirstListing || loadFailed) ? null : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[28px] border border-dashed border-black/[0.1] bg-white py-20 text-center">
          <p className="text-[15px] font-semibold text-slate-900">No homes match that search</p>
          <p className="mt-1 text-[13px] text-slate-500">Try another name or address.</p>
          <button
            type="button"
            onClick={handleUploadClick}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-slate-900 px-5 text-[14px] font-bold text-white hover:bg-black"
          >
            <Plus className="h-4 w-4" />
            Add a home
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sc) => (
            <ListingCard
              key={sc.id}
              sc={sc}
              openHouse={openHouseByShowcase[sc.id] || null}
              onAnalytics={setAnalyticsTarget}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onShare={setShareTarget}
              onMap={handleMap}
              onOpenHouse={handleOpenHouse}
              openHouseLoading={openHouseLoadingId === sc.id}
              isDeleting={deletingId === sc.id}
            />
          ))}
        </div>
      )}

      {showUpload && (
        <UploadPropertyModal
          onClose={() => setShowUpload(false)}
          onFirstListingPublished={() => setShowUpload(false)}
        />
      )}
      {editTarget && <UploadPropertyModal showcase={editTarget} onClose={() => setEditTarget(null)} />}
      {shareTarget && <ShareModal showcase={shareTarget} onClose={() => setShareTarget(null)} />}
      {analyticsTarget && (
        <ListingAnalyticsModal
          showcase={analyticsTarget}
          buyers={allBuyerLeads.filter((l) => l.showcase_id === analyticsTarget.id)}
          onClose={() => setAnalyticsTarget(null)}
          onSelectBuyer={setSelectedBuyer}
          onShare={(sc) => { setAnalyticsTarget(null); setShareTarget(sc); }}
        />
      )}
      {selectedBuyer && (
        <BuyerProfilePanel
          lead={allBuyerLeads.find(lead => lead.id === selectedBuyer.id) || selectedBuyer}
          allLeads={allBuyerLeads}
          showcasesOverride={showcases}
          isDemo={isDemo}
          onClose={() => setSelectedBuyer(null)}
        />
      )}
      {mapTarget && (
        <ListingMapModal showcase={mapTarget} onClose={() => setMapTarget(null)} />
      )}
      {openHouseTarget && (
        <OpenHouseShareModal
          openHouse={openHouseTarget.openHouse}
          showcase={openHouseTarget.showcase}
          onClose={() => setOpenHouseTarget(null)}
          onUpdated={(updated) => setOpenHouseTarget((prev) => (
            prev ? { ...prev, openHouse: { ...prev.openHouse, ...updated } } : prev
          ))}
        />
      )}
    </div>
  );
}