import { useMemo, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useAuth } from "@/lib/AuthContext";
import { useWorkspaceMode } from "@/hooks/useWorkspaceMode";
import { expandBuyerLeadsForDisplay, excludeAgentOwnLeads, prepareBuyerIntelligenceRows } from "@/lib/buyerLeads";
import {
  DEMO_LEADS,
  DEMO_COMMENTS,
  DEMO_INVITES,
  DEMO_MESSAGES,
} from "@/data/demoBuyerIntelligence";
import {
  DEMO_PROPERTIES,
  DEMO_SELLER_LEADS,
  getDemoPropertyById,
} from "@/data/demoSellerIntelligence";
import {
  DEMO_SHOWCASES_QUERY_KEY,
  getDemoShowcases,
} from "@/lib/demoShowcaseOverrides";
import {
  filterLeadsForPortalShowcases,
  filterMessagesForPortalShowcases,
  hasPublishedLiveListing,
  markRealtorLiveListingPublished,
  resolveRealtorPortalShowcases,
} from "@/lib/realtorPortalData";
import { listListingBuyers } from "@/lib/listListingBuyers";
import { getGuestClaimId, ensureGuestClaim } from "@/lib/guestClaim";

/** One shared cache entry for buyer activity, so every page reuses the same request. */
const LISTING_BUYER_ACTIVITY_KEY = (userId) => ["listing-buyer-activity", userId];

export function useWorkspaceShowcases() {
  const { isDemo } = useWorkspaceMode();
  const { user, isAuthenticated, isLoadingAuth = false } = useAuth();
  const [liveEpoch, setLiveEpoch] = useState(0);
  const [guestClaimId, setGuestClaimId] = useState(null);
  const [guestClaimChecked, setGuestClaimChecked] = useState(false);
  const isGuestMode = !isDemo && !isAuthenticated;

  useEffect(() => {
    if (!isGuestMode) {
      setGuestClaimId(null);
      return;
    }
    let cancelled = false;
    ensureGuestClaim();
    getGuestClaimId().then((id) => {
      if (!cancelled) {
        setGuestClaimId(id);
        setGuestClaimChecked(true);
      }
    }).catch(() => {
      if (!cancelled) setGuestClaimChecked(true);
    });
    return () => { cancelled = true; };
  }, [isGuestMode]);

  const demoQuery = useQuery({
    queryKey: DEMO_SHOWCASES_QUERY_KEY,
    queryFn: () => getDemoShowcases(),
    enabled: isDemo,
    staleTime: Infinity,
  });

  const guestQuery = useQuery({
    queryKey: ["showcases", "guest", guestClaimId],
    queryFn: () => base44.entities.Showcase.filter({ guest_claim_id: guestClaimId }, "-created_date", 100),
    enabled: isGuestMode && !!guestClaimId,
  });

  const query = useQuery({
    queryKey: ["showcases", user?.id],
    queryFn: () => base44.entities.Showcase.filter({ created_by_id: user.id }, "-created_date", 100),
    enabled: !!user?.id && !isDemo && isAuthenticated,
  });

  const resolved = useMemo(() => {
    if (isDemo) {
      return {
        showcases: demoQuery.data ?? getDemoShowcases(),
        usingMockData: true,
      };
    }
    if (isGuestMode) {
      return {
        showcases: guestQuery.data ?? [],
        usingMockData: false,
      };
    }
    void liveEpoch;
    // Production (authenticated, non-demo route): never fall back to demo fixtures.
    return resolveRealtorPortalShowcases(query.data ?? [], getDemoShowcases(), {
      allowDemoFallback: false,
    });
  }, [isDemo, isGuestMode, demoQuery.data, guestQuery.data, query.data, liveEpoch]);

  useEffect(() => {
    if (isDemo || isGuestMode || !query.data) return;

    if (resolved?.shouldPromoteLive) {
      markRealtorLiveListingPublished(resolved.sampleCandidates || []);
      setLiveEpoch((value) => value + 1);
      return;
    }

    const explicitReal = query.data.filter((showcase) => showcase?.is_sample === false);
    if (explicitReal.length > 0 && !hasPublishedLiveListing()) {
      const samples = query.data.filter((showcase) => showcase?.is_sample !== false);
      markRealtorLiveListingPublished(samples);
      setLiveEpoch((value) => value + 1);
    }
  }, [
    isDemo,
    isGuestMode,
    query.data,
    resolved?.shouldPromoteLive,
    (resolved?.sampleCandidates || []).map((s) => s?.id).join(','),
  ]);

  if (isDemo) {
    return { data: resolved.showcases, isLoading: false, isDemo: true, usingMockData: true };
  }

  if (isGuestMode) {
    return {
      ...guestQuery,
      // Auth still resolving or guest claim not minted yet: not "zero listings".
      isLoading: guestQuery.isLoading || isLoadingAuth || !guestClaimChecked,
      data: resolved.showcases,
      isDemo: false,
      usingMockData: false,
      isGuest: true,
    };
  }

  return {
    ...query,
    isLoading: query.isLoading || (isAuthenticated && !user?.id),
    data: resolved.showcases,
    isDemo: false,
    usingMockData: resolved.usingMockData,
  };
}

export function useWorkspaceBuyerLeads(options = {}) {
  const qc = useQueryClient();
  const { expanded = true } = options;
  const { isDemo } = useWorkspaceMode();
  const user = useCurrentUser();
  const { isLoadingAuth = false } = useAuth();
  const {
    data: showcases = [],
    usingMockData: showcasesAreMock = false,
    isLoading: showcasesLoading = false,
  } = useWorkspaceShowcases();

  useEffect(() => {
    if (!user?.id || isDemo) return;
    return base44.entities.BuyerLead.subscribe(() => {
      qc.invalidateQueries({ queryKey: ["listing-buyer-activity", user.id] });
    });
  }, [user?.id, isDemo, qc]);

  // Buyer activity is created by buyers; the server joins it via the caller's own listings.
  // It no longer waits for the Showcase list: with no ids the function returns every owned
  // listing's activity, and the result is scoped to the visible listings below. That makes
  // this read run in parallel with the listings and messages reads (one round trip fewer).
  const activityQuery = useQuery({
    queryKey: LISTING_BUYER_ACTIVITY_KEY(user?.id),
    queryFn: () => listListingBuyers(),
    enabled: !!user?.id && !isDemo,
  });

  const demoLeads = useMemo(
    () => (expanded ? expandBuyerLeadsForDisplay(DEMO_LEADS, DEMO_INVITES) : DEMO_LEADS),
    [expanded],
  );

  const productionLeads = useMemo(() => {
    if (showcasesAreMock) {
      return demoLeads;
    }

    const filtered = excludeAgentOwnLeads(activityQuery.data?.leads ?? [], user);
    const scoped = filterLeadsForPortalShowcases(filtered, showcases, { usingMockData: false });
    return expanded
      ? prepareBuyerIntelligenceRows(scoped, activityQuery.data?.invites ?? [])
      : scoped;
  }, [
    showcasesAreMock,
    showcases,
    activityQuery.data,
    user,
    expanded,
    demoLeads,
  ]);

  if (isDemo) {
    return {
      data: demoLeads,
      rawLeads: DEMO_LEADS,
      invites: DEMO_INVITES,
      isLoading: false,
      isDemo: true,
      usingMockData: true,
    };
  }

  return {
    data: productionLeads,
    rawLeads: showcasesAreMock ? DEMO_LEADS : (activityQuery.data?.leads ?? []),
    invites: showcasesAreMock ? DEMO_INVITES : (activityQuery.data?.invites ?? []),
    // Still loading while auth hasn't produced a user yet (query disabled ≠ "no buyers").
    isLoading: showcasesLoading || activityQuery.isLoading
      || (!showcasesAreMock && !user?.id && isLoadingAuth),
    isError: !showcasesAreMock && activityQuery.isError,
    isDemo: false,
    usingMockData: showcasesAreMock,
  };
}

export function useClassicWorkspaceComments() {
  const { isDemo } = useWorkspaceMode();
  const { usingMockData: showcasesAreMock = false } = useWorkspaceShowcases();

  // ClassicWorkspaceComment RLS blocks direct SDK reads; use
  // classicworkspace/listComments per showcase for realtor analytics.
  if (isDemo || showcasesAreMock) {
    return { data: DEMO_COMMENTS, isLoading: false, isDemo: true, usingMockData: true };
  }

  return { data: [], isLoading: false, isDemo: false, usingMockData: false };
}

export function useClassicWorkspaceInvites() {
  const { isDemo } = useWorkspaceMode();
  const user = useCurrentUser();
  const { usingMockData: showcasesAreMock = false } = useWorkspaceShowcases();

  const query = useQuery({
    queryKey: LISTING_BUYER_ACTIVITY_KEY(user?.id),
    queryFn: () => listListingBuyers(),
    enabled: !!user?.id && !isDemo,
  });

  if (isDemo || showcasesAreMock) {
    return { data: DEMO_INVITES, isLoading: false, isDemo: true, usingMockData: true };
  }

  return {
    data: query.data?.invites ?? [],
    isLoading: query.isLoading,
    isDemo: false,
    usingMockData: false,
  };
}

export function useWorkspaceMessages() {
  const { isDemo } = useWorkspaceMode();
  const user = useCurrentUser();
  const { data: showcases = [], usingMockData: showcasesAreMock = false } = useWorkspaceShowcases();

  const query = useQuery({
    queryKey: ["messages-realtor", user?.id],
    queryFn: () => base44.entities.Message.filter({ realtor_id: user.id }, "created_date", 1000),
    enabled: !!user?.id && !isDemo,
  });

  const messages = useMemo(() => {
    if (isDemo || showcasesAreMock) return DEMO_MESSAGES;
    return filterMessagesForPortalShowcases(query.data ?? [], showcases, { usingMockData: false });
  }, [isDemo, showcasesAreMock, query.data, showcases]);

  if (isDemo || showcasesAreMock) {
    return { data: messages, isLoading: false, isDemo: true, demoRealtorId: "demo-realtor", usingMockData: true };
  }

  return { ...query, data: messages, isDemo: false, demoRealtorId: null, usingMockData: false };
}

export function useWorkspaceProperties({ enabled = true } = {}) {
  const { isDemo } = useWorkspaceMode();
  const user = useCurrentUser();
  const { usingMockData: showcasesAreMock = false } = useWorkspaceShowcases();
  const live = hasPublishedLiveListing();
  const queryEnabled = enabled && !!user?.id && !isDemo;

  const propsQuery = useQuery({
    queryKey: ["properties", user?.id],
    queryFn: () => base44.entities.Property.filter({ created_by_id: user.id }, "-seller_probability", 100),
    enabled: queryEnabled,
  });

  const leadsQuery = useQuery({
    queryKey: ["seller-leads", user?.id],
    queryFn: () => base44.entities.SellerLead.filter({ created_by_id: user.id }, "-seller_intent_score", 200),
    enabled: queryEnabled,
  });

  if (isDemo) {
    return {
      properties: DEMO_PROPERTIES,
      sellerLeads: DEMO_SELLER_LEADS,
      isLoading: false,
      isDemo: true,
      usingMockData: true,
    };
  }

  // After the realtor publishes live listings, never fall back to seller mock data.
  const allowMockFallback = !live && showcasesAreMock;
  const properties = propsQuery.data?.length
    ? propsQuery.data
    : (allowMockFallback ? DEMO_PROPERTIES : []);
  const sellerLeads = leadsQuery.data?.length
    ? leadsQuery.data
    : (allowMockFallback ? DEMO_SELLER_LEADS : []);

  return {
    properties,
    sellerLeads,
    isLoading: propsQuery.isLoading,
    isDemo: false,
    usingMockData: allowMockFallback && (!propsQuery.data?.length || !leadsQuery.data?.length),
  };
}


export { getDemoPropertyById };