import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Home,
  Clock,
  Eye,
  Scale,
  Sparkles,
  Link2,
  Users,
  MapPin,
  Heart,
  Copy,
} from 'lucide-react';
import SharedPropertyCard from '../components/buyer/SharedPropertyCard';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { useToast } from '@/components/ui/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { removeCollectedListing } from '@/lib/buyerCollectedListings';
import InlineListingWorkspace from '@/components/buyer/InlineListingWorkspace';
import { useAuth } from '@/lib/AuthContext';
import BuyerJourneyOverview from '@/components/buyer/BuyerJourneyOverview';

const SORT_OPTIONS = [
  { id: 'recent', label: 'Recently viewed' },
  { id: 'visits', label: 'Most visits' },
  { id: 'alpha', label: 'A–Z' },
];

function isRecentlyViewed(lastActivity) {
  if (!lastActivity) return false;
  const diff = Date.now() - new Date(lastActivity).getTime();
  return diff <= 7 * 24 * 60 * 60 * 1000;
}

export default function MyProperties() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const { user: authUser } = useAuth();
  const { user, entries, realtorSharedEntries, isLoading } = useBuyerSharedProperties();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [localEntries, setLocalEntries] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState(null);

  // Merge localStorage-collected removals locally for instant feedback before reload.
  const visibleEntries = useMemo(() => {
    const removedIds = new Set(localEntries);
    if (removedIds.size === 0) return entries;
    return entries.filter((e) => !removedIds.has(e.lead?.id));
  }, [entries, localEntries]);

  useEffect(() => {
    setSelectedLeadId(null);
    setLocalEntries([]);
  }, [entries]);

  const selectedEntry = visibleEntries.find((e) => e.lead?.id === selectedLeadId) || null;

  const handleOpenWorkspace = (lead) => {
    setSelectedLeadId(lead.id);
    setTimeout(() => {
      document.getElementById('inline-workspace-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const handleDeleteProperty = async (lead) => {
    const isCollected = String(lead?.id || '').startsWith('collected-');
    if (isCollected) {
      removeCollectedListing(user, lead.id);
      setLocalEntries((prev) => [...prev, lead.id]);
      toast({ title: 'Removed', description: 'Listing removed from your collection.' });
      return;
    }
    await base44.entities.BuyerLead.delete(lead.id);
    setLocalEntries((prev) => [...prev, lead.id]);
    await queryClient.invalidateQueries({ queryKey: ['my-buyer-leads'] });
    toast({ title: 'Removed', description: 'Listing removed from your dashboard.' });
  };

  const filtered = useMemo(() => {
    let list = visibleEntries.filter(({ lead, showcase }) => {
      if (!search) return true;
      const q = search.toLowerCase();
      const title = (showcase?.title || lead.property_viewed || '').toLowerCase();
      const address = (showcase?.address || '').toLowerCase();
      return title.includes(q) || address.includes(q);
    });

    if (sort === 'recent') {
      list = [...list].sort(
        (a, b) => new Date(b.lead.last_activity || 0) - new Date(a.lead.last_activity || 0)
      );
    } else if (sort === 'visits') {
      list = [...list].sort(
        (a, b) => (b.lead.number_of_visits || 0) - (a.lead.number_of_visits || 0)
      );
    } else if (sort === 'alpha') {
      list = [...list].sort((a, b) => {
        const titleA = (a.showcase?.title || a.lead.property_viewed || '').toLowerCase();
        const titleB = (b.showcase?.title || b.lead.property_viewed || '').toLowerCase();
        return titleA.localeCompare(titleB);
      });
    }

    return list;
  }, [visibleEntries, search, sort]);

  const recentCount = visibleEntries.filter(({ lead }) => isRecentlyViewed(lead?.last_activity)).length;
  const firstName = user?.full_name?.split(' ')[0];
  const totalVisits = entries.reduce((sum, { lead }) => sum + (lead?.number_of_visits || 0), 0);

  const categories = useMemo(() => {
    const sharedByRealtor = visibleEntries.filter((e) => e.sourceType === 'shared_by_realtor').length;
    const onlineLinks = visibleEntries.filter((e) => e.sourceType === 'online_link').length;
    const visitedInPerson = visibleEntries.filter((e) => e.sourceType === 'visited_in_person').length;
    const liked = visibleEntries.filter((e) => {
      const c = e.collected;
      if (c?.liked) return true;
      return (e.lead?.number_of_visits || 0) >= 3;
    }).length;
    return { sharedByRealtor, onlineLinks, visitedInPerson, liked };
  }, [visibleEntries]);

  const journeyInsights = useMemo(() => {
    const priceValues = entries
      .map((e) => Number(String(e.showcase?.price || '').replace(/[^0-9.]/g, '')))
      .filter((n) => Number.isFinite(n) && n > 0);
    const minPrice = priceValues.length ? Math.min(...priceValues) : null;
    const maxPrice = priceValues.length ? Math.max(...priceValues) : null;

    const neighborhoodCounts = new Map();
    entries.forEach(({ showcase }) => {
      const address = showcase?.address || '';
      const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
      const area = parts.length >= 2 ? parts[1] : parts[0];
      if (!area) return;
      neighborhoodCounts.set(area, (neighborhoodCounts.get(area) || 0) + 1);
    });
    const topNeighborhoods = [...neighborhoodCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    const styleHints = { modern: 0, condo: 0, singleFamily: 0, townhouse: 0, victorian: 0 };
    entries.forEach(({ showcase, lead }) => {
      const text = `${showcase?.title || ''} ${showcase?.description || ''} ${lead?.property_viewed || ''}`.toLowerCase();
      if (text.includes('modern')) styleHints.modern += 1;
      if (text.includes('condo')) styleHints.condo += 1;
      if (text.includes('single')) styleHints.singleFamily += 1;
      if (text.includes('town')) styleHints.townhouse += 1;
      if (text.includes('victorian')) styleHints.victorian += 1;
    });
    const commonStyles = Object.entries(styleHints)
      .sort((a, b) => b[1] - a[1])
      .filter(([, count]) => count > 0)
      .slice(0, 3)
      .map(([name]) => ({
        modern: 'Modern',
        condo: 'Condo',
        singleFamily: 'Single Family',
        townhouse: 'Townhouse',
        victorian: 'Victorian',
      }[name]));

    const preferredFeatures = new Map();
    const rejectedFeatures = new Map();
    realtorSharedEntries.forEach(({ lead }) => {
      String(lead?.ai_key_priorities || '')
        .split(/[,;•\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((feature) => preferredFeatures.set(feature, (preferredFeatures.get(feature) || 0) + 1));
      String(lead?.ai_concerns || '')
        .split(/[,;•\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((feature) => rejectedFeatures.set(feature, (rejectedFeatures.get(feature) || 0) + 1));
    });

    const topPreferred = [...preferredFeatures.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f]) => f);
    const topRejected = [...rejectedFeatures.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f]) => f);

    const hiddenPatterns = [];
    if (categories.onlineLinks > categories.sharedByRealtor) {
      hiddenPatterns.push('You proactively discover many homes before agent sharing.');
    }
    if (categories.visitedInPerson > 0) {
      hiddenPatterns.push('In-person tours are influencing your final shortlist.');
    }
    if (totalVisits >= entries.length * 2) {
      hiddenPatterns.push('You revisit homes multiple times before deciding.');
    }

    return {
      priceRange: minPrice && maxPrice ? `$${minPrice.toLocaleString()} – $${maxPrice.toLocaleString()}` : 'Not enough data yet',
      neighborhoods: topNeighborhoods.length ? topNeighborhoods.join(' · ') : 'Not enough data yet',
      styles: commonStyles.length ? commonStyles.join(' · ') : 'Not enough data yet',
      preferred: topPreferred.length ? topPreferred.join(' · ') : 'Not enough data yet',
      rejected: topRejected.length ? topRejected.join(' · ') : 'Not enough data yet',
      patterns: hiddenPatterns.length ? hiddenPatterns : ['Keep collecting homes to reveal your hidden buying patterns.'],
    };
  }, [entries, realtorSharedEntries, categories.onlineLinks, categories.sharedByRealtor, categories.visitedInPerson, totalVisits]);

  const handleShareRealtor = () => {
    const link = `${window.location.origin}/my-properties`;
    navigator.clipboard?.writeText(link).then(
      () => toast({ title: 'Link copied', description: 'Share it with your realtor.' }),
      () => toast({ title: 'Copy failed', description: link, variant: 'destructive' })
    );
  };

  return (
    <div className="min-h-full bg-[#F5F5F7] text-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-5 sm:px-6 md:px-8 md:py-7">
        {/* Phone: homes list first, summaries below. Desktop keeps the original order (order-* utilities). */}
        <header className="order-1 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="mb-1 text-[13px] font-semibold text-slate-500">Buyer home</p>
            <h2 className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 md:text-[34px]">
              {firstName ? `Hi, ${firstName}` : 'Good to see you'}
            </h2>
            <p className="mt-1.5 max-w-xl text-[15px] leading-snug text-slate-500">
              All the homes you saved — from links, tours, and your realtor — in one calm place.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              to="/my-properties/collect"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 text-[14px] font-bold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Link2 className="h-4 w-4" />
              Browse
            </Link>
            <Link
              to="/my-properties/compare"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-slate-900 px-5 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-black"
            >
              <Scale className="h-4 w-4" />
              Compare
            </Link>
            {/* Phone: lives in the header so it never floats over a card's actions. Desktop keeps the floating pill. */}
            <Link
              to="/my-properties/map"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 text-[14px] font-bold text-slate-800 transition-colors hover:bg-slate-50 md:hidden"
            >
              <Sparkles className="h-4 w-4" />
              3D map
            </Link>
          </div>
        </header>

        <div className="order-4 md:order-2">
          <BuyerJourneyOverview
            key={authUser?.id || user?.id || 'buyer'}
            user={authUser || user}
            homesSaved={entries.length}
            touredInPerson={categories.visitedInPerson}
          />
        </div>

        <div className="order-5 grid grid-cols-2 gap-2.5 md:order-3 md:grid-cols-4">
          <StatTile icon={Home} value={entries.length} label="Homes saved" />
          <StatTile icon={Clock} value={recentCount} label="Viewed this week" />
          <StatTile icon={Eye} value={totalVisits} label="Total visits" />
          <StatTile icon={Heart} value={categories.liked} label="Liked" />
          <StatTile icon={Users} value={categories.sharedByRealtor} label="From your agent" />
          <StatTile icon={Link2} value={categories.onlineLinks} label="From links" />
          <StatTile icon={MapPin} value={categories.visitedInPerson} label="Toured in person" />
          <StatTile icon={Sparkles} value={entries.length} label="In your pattern" />
        </div>

        <section className="order-6 rounded-3xl border border-black/[0.06] bg-white p-5 shadow-sm shadow-black/[0.02] sm:p-6 md:order-4">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[18px] font-bold tracking-tight text-slate-900">What you seem to like</h3>
              <p className="text-[13px] text-slate-500">Simple patterns from the homes you save</p>
            </div>
          </div>
          <div className="grid gap-2.5 text-[13px] md:grid-cols-2">
            <InsightTile label="Price range" value={journeyInsights.priceRange} />
            <InsightTile label="Neighborhoods" value={journeyInsights.neighborhoods} />
            <InsightTile label="Home styles" value={journeyInsights.styles} />
            <InsightTile label="You often want" value={journeyInsights.preferred} />
            <InsightTile label="You often skip" value={journeyInsights.rejected} />
            <div className="rounded-2xl border border-black/[0.06] bg-[#F5F5F7] p-4 md:col-span-2">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Patterns
              </p>
              <ul className="space-y-1.5">
                {journeyInsights.patterns.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-slate-700">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-900" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <div className="order-2 flex flex-col gap-3 sm:flex-row sm:items-center md:order-5">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name or address…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-2xl border border-black/[0.08] bg-white py-3 pl-11 pr-4 text-[15px] text-slate-900 outline-none focus:border-slate-400"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-2xl border border-black/[0.08] bg-white px-4 py-3 text-[14px] font-semibold text-slate-800 outline-none focus:border-slate-400"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <section className="order-7 rounded-3xl border border-black/[0.06] bg-white p-5 shadow-sm shadow-black/[0.02] sm:p-6 md:order-6">
          <h3 className="text-[18px] font-bold tracking-tight text-slate-900">Share with your realtor</h3>
          <p className="mt-1 max-w-2xl text-[14px] leading-snug text-slate-500">
            Send them this page, or save listing links so you can compare options together.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleShareRealtor}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-slate-900 px-5 text-[14px] font-bold text-white shadow-sm hover:bg-black"
            >
              <Copy className="h-4 w-4" />
              Copy link for realtor
            </button>
            <Link
              to="/my-properties/collect"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-black/[0.08] bg-white px-5 text-[14px] font-bold text-slate-800 hover:bg-slate-50"
            >
              <Link2 className="h-4 w-4" />
              Save a listing link
            </Link>
          </div>
        </section>

        <div className="order-3 md:order-7">
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array(3)
              .fill(0)
              .map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-3xl border border-black/[0.06] bg-white"
                />
              ))}
          </div>
        ) : filtered.length === 0 && !selectedEntry ? (
          <div className="rounded-3xl border border-black/[0.06] bg-white px-4 py-16 text-center shadow-sm">
            <h3 className="text-[20px] font-bold tracking-tight text-slate-900">No homes yet</h3>
            <p className="mx-auto mt-2 max-w-md text-[14px] leading-snug text-slate-500">
              Save a listing link, get one from your realtor, or add a home you toured in person.
            </p>
            <Link
              to="/my-properties/collect"
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-slate-900 px-5 text-[14px] font-bold text-white shadow-sm hover:bg-black"
            >
              <Link2 className="h-4 w-4" />
              Save your first home
            </Link>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4 lg:flex-row">
            <div className="grid w-full min-w-0 flex-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleEntries.map(({ lead, showcase }) => (
                <SharedPropertyCard
                  key={lead.id}
                  showcase={showcase}
                  buyerLead={lead}
                  onDelete={handleDeleteProperty}
                  onOpenWorkspace={showcase ? handleOpenWorkspace : undefined}
                  isSelected={selectedLeadId === lead.id}
                />
              ))}
            </div>

            {selectedEntry && (
              <div
                id="inline-workspace-panel"
                className="fixed inset-x-0 bottom-0 top-16 z-50 w-full lg:static lg:inset-auto lg:z-auto lg:h-[calc(100vh-8rem)] lg:w-[400px] lg:shrink-0"
              >
                <InlineListingWorkspace
                  showcase={selectedEntry.showcase}
                  currentUser={authUser || user}
                  onClose={() => setSelectedLeadId(null)}
                />
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      <Link
        to="/my-properties/map"
        aria-label="Open 3D map"
        className="fixed bottom-24 right-5 z-30 hidden items-center lg:bottom-6 lg:right-6 md:inline-flex gap-2 rounded-full bg-slate-900 py-3 pl-4 pr-5 text-[14px] font-bold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-black"
      >
        <Sparkles className="h-5 w-5" />
        3D map
      </Link>
    </div>
  );
}

function StatTile({ icon: Icon, value, label }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-black/[0.06] bg-white px-3.5 py-3 shadow-sm shadow-black/[0.02]">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-[22px] font-bold leading-none tracking-tight text-slate-900">{value}</p>
        <p className="mt-1.5 text-[11px] font-semibold leading-tight text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function InsightTile({ label, value }) {
  return (
    <div className="rounded-2xl border border-black/[0.06] bg-[#F5F5F7] p-4">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-[14px] font-medium text-slate-800">{value}</p>
    </div>
  );
}