import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { loadCollectedListings } from '@/lib/buyerCollectedListings';

function dedupeLeadsByShowcase(leads) {
  const byShowcase = new Map();
  for (const lead of leads) {
    if (!lead.showcase_id) continue;
    const existing = byShowcase.get(lead.showcase_id);
    if (!existing) {
      byShowcase.set(lead.showcase_id, lead);
      continue;
    }
    const existingTime = new Date(existing.last_activity || 0).getTime();
    const leadTime = new Date(lead.last_activity || 0).getTime();
    if (leadTime > existingTime) {
      byShowcase.set(lead.showcase_id, lead);
    }
  }
  return Array.from(byShowcase.values());
}

export function useBuyerSharedProperties() {
  const { data: user } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => base44.auth.me(),
  });

  const { data: buyerLeads = [], isLoading: leadsLoading } = useQuery({
    queryKey: ['my-buyer-leads', user?.email],
    queryFn: () => base44.entities.BuyerLead.filter({ email: user.email }, '-last_activity', 50),
    enabled: !!user?.email,
  });

  const uniqueLeads = useMemo(() => dedupeLeadsByShowcase(buyerLeads), [buyerLeads]);

  const showcaseIds = useMemo(
    () => [...new Set(uniqueLeads.map((l) => l.showcase_id).filter(Boolean))],
    [uniqueLeads],
  );

  const { data: showcases = [], isLoading: showcasesLoading } = useQuery({
    queryKey: ['my-showcases', showcaseIds.join(',')],
    queryFn: async () => {
      // Fetch only the showcases this buyer actually has a lead for — never
      // pull every realtor's listing into the buyer's browser.
      const results = await Promise.all(
        showcaseIds.map((id) => base44.entities.Showcase.get(id).catch(() => null)),
      );
      return results.filter(Boolean);
    },
    enabled: showcaseIds.length > 0,
  });

  const entries = useMemo(
    () => uniqueLeads.map((lead) => ({
      lead,
      showcase: showcases.find((s) => s.id === lead.showcase_id) || null,
      sourceType: 'shared_by_realtor',
    })),
    [uniqueLeads, showcases],
  );

  const collectedEntries = useMemo(() => {
    if (typeof window === 'undefined') return [];
    return loadCollectedListings(user).map((item) => ({
      lead: {
        id: item.id,
        property_viewed: item.title,
        number_of_visits: item.visit_count || 1,
        last_activity: item.last_visited_at || item.collected_at,
        source: item.source,
      },
      showcase: {
        id: item.showcase_id || `collected-${item.id}`,
        title: item.title,
        address: item.address || '',
        price: item.price || '',
        beds: item.beds,
        baths: item.baths,
        sqft: item.sqft,
        mls_link: item.url,
        thumbnail_url: item.thumbnail_url || '',
        share_token: item.share_token || null,
        open_house_token: item.open_house_token || null,
      },
      collected: item,
      sourceType: item.source_type || 'online_link',
    }));
  }, [user?.id, user?.email]);

  const combinedEntries = useMemo(
    () => [...entries, ...collectedEntries],
    [entries, collectedEntries],
  );

  const isLoading = leadsLoading || (showcaseIds.length > 0 && showcasesLoading);

  return {
    user,
    entries: combinedEntries,
    realtorSharedEntries: entries,
    collectedEntries,
    uniqueLeads,
    showcases,
    isLoading,
  };
}