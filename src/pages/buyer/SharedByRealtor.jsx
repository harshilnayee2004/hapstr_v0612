import { useEffect, useMemo, useState } from 'react';
import { Loader2, Share2, Search, FlaskConical } from 'lucide-react';
import SharedPropertyCard from '@/components/buyer/SharedPropertyCard';
import BuyerModeToggle from '@/components/buyer/BuyerModeToggle';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { useToast } from '@/components/ui/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { getBuyerMode, BUYER_MODE } from '@/lib/buyerDemoMode';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformAdmin } from '@/lib/adminAuth';
import { getDemoShowcases } from '@/lib/demoShowcaseOverrides';
import { DEMO_LEADS } from '@/data/demoBuyerIntelligence';

function buildDemoSharedEntries() {
  return getDemoShowcases().map((showcase) => {
    const lead = DEMO_LEADS.find((l) => l.showcase_id === showcase.id) || null;
    return {
      lead: lead
        ? {
            id: lead.id,
            source: lead.first_touch_source || 'Direct Link',
            number_of_visits: lead.number_of_visits || 1,
            last_activity: lead.last_activity,
            property_viewed: lead.property_viewed,
          }
        : {
            id: `demo-shared-${showcase.id}`,
            source: 'Direct Link',
            number_of_visits: 1,
            last_activity: showcase.updated_date || showcase.created_date,
            property_viewed: showcase.title,
          },
      showcase: { ...showcase, is_sample: true },
      sourceType: 'demo_mockup',
    };
  });
}

export default function SharedByRealtor() {
  const { user, realtorSharedEntries, isLoading } = useBuyerSharedProperties();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [removingIds, setRemovingIds] = useState([]);
  const [mode, setMode] = useState(getBuyerMode());

  useEffect(() => {
    const handler = (e) => setMode(e.detail.mode);
    window.addEventListener('hapstr-buyer-mode-change', handler);
    return () => window.removeEventListener('hapstr-buyer-mode-change', handler);
  }, []);

  const { user: authUser } = useAuth();
  // Sample-data preview is an admin-only tool; buyers always see live data.
  const canPreview = isPlatformAdmin(authUser);
  const isDemo = canPreview && mode === BUYER_MODE.DEMO;

  const visible = useMemo(() => {
    const removed = new Set(removingIds);
    let list = isDemo
      ? buildDemoSharedEntries()
      : realtorSharedEntries.filter(
          (e) => !removed.has(e.lead?.id) && !e.showcase?.is_sample,
        );
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(({ lead, showcase }) => {
        const title = (showcase?.title || lead?.property_viewed || '').toLowerCase();
        const address = (showcase?.address || '').toLowerCase();
        return title.includes(q) || address.includes(q);
      });
    }
    return [...list].sort(
      (a, b) => new Date(b.lead?.last_activity || 0) - new Date(a.lead?.last_activity || 0),
    );
  }, [isDemo, realtorSharedEntries, search, removingIds]);

  const handleDelete = async (lead) => {
    if (!lead?.id || isDemo) return;
    try {
      await base44.entities.BuyerLead.delete(lead.id);
      setRemovingIds((prev) => [...prev, lead.id]);
      await queryClient.invalidateQueries({ queryKey: ['my-buyer-leads'] });
      toast({ title: 'Removed', description: 'Listing removed from your shared homes.' });
    } catch (err) {
      toast({
        title: 'Could not remove',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <Share2 className="w-6 h-6 text-primary" />
            From your agent
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Homes your agent shared directly or posted on social media — tap any card to reopen the tour.
          </p>
        </div>
        {canPreview ? <BuyerModeToggle /> : null}
      </div>

      {isDemo ? (
        <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-foreground">
          <FlaskConical className="w-4 h-4 text-primary" />
          Showing sample homes. Switch to Live data to see yours.
        </div>
      ) : null}

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title or address"
          className="w-full pl-9 pr-3 py-2.5 text-sm bg-secondary/20 border border-border/60 rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
      </div>

      {isLoading && !isDemo ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 bg-secondary/10 py-14 text-center">
          <Share2 className="w-8 h-8 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">No realtor-shared homes yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            When your agent sends you a listing link, it will appear here.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visible.map(({ lead, showcase }) => (
            <SharedPropertyCard
              key={lead?.id || showcase?.id}
              showcase={showcase}
              buyerLead={lead}
              onDelete={isDemo ? undefined : handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}