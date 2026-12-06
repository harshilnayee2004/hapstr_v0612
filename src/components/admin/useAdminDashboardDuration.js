import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { queryClientInstance } from '@/lib/query-client';
import filterAdminRecords from '@/features/admin/data/filterAdminRecords';
import { fetchLiveInternalAccountRules } from '@/features/admin/data/liveAdminData';
import { buildAdminUserMetrics } from '@/lib/adminUserMetrics';
import { getInternalMatcher } from '@/lib/internalAccounts';
import {
  countInWindow,
  countListingsInRange,
  dailyCounts,
  isExternalListing,
  periodStart,
  previousPeriod,
  sparkDaysFor,
  userSignupTime,
} from '@/lib/adminDashboardMetrics';
import { buildListingStatusMix } from '@/lib/adminStatusMix';

const LISTING_FETCH_LIMIT = 500;

/** One shared, short-lived Showcase inventory so switching Duration doesn't refetch it. */
async function fetchDashboardShowcases() {
  return queryClientInstance.fetchQuery({
    queryKey: ['admin', 'dashboard-showcases'],
    staleTime: 60_000,
    queryFn: async () => {
      const rows = await base44.entities.Showcase.list('-created_date', LISTING_FETCH_LIMIT);
      const list = Array.isArray(rows) ? rows : [];
      return { rows: await filterAdminRecords(list), rawCount: list.length };
    },
  });
}

export default function useAdminDashboardDuration(period, enabled) {
  return useQuery({
    queryKey: ['admin', 'dashboard-duration', period],
    enabled,
    queryFn: async () => {
      const now = new Date();
      const since = periodStart(period, now)?.toISOString();
      const prev = previousPeriod(period, now);
      // One user fetch covers the current AND the comparison window, so deltas and
      // sparklines come from signup timestamps already on the rows (no extra endpoint).
      const sparkDays = sparkDaysFor(period);
      const sparkStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - Math.max(0, sparkDays - 1));
      const userSince = since
        ? new Date(Math.min(Date.parse(since), prev ? prev.start.getTime() : Infinity, sparkStart.getTime())).toISOString()
        : null;
      const [totals, people, internalRules, showcases] = await Promise.all([
        base44.functions.invoke('admin/folderStats', { conversionTotalsOnly: true, since }),
        since ? base44.functions.invoke('admin/listPlatformUsers', { since: userSince }) : null,
        fetchLiveInternalAccountRules(),
        fetchDashboardShowcases().catch(() => null),
      ]);
      if (!Number.isFinite(totals.data?.folders) || !Number.isFinite(totals.data?.workspaces)
        || (since && (!Number.isFinite(totals.data.visitors) || !Array.isArray(people?.data?.users)))) {
        throw new Error('Dashboard totals unavailable');
      }
      const { matches } = getInternalMatcher(internalRules);
      const fetchLimit = showcases && showcases.rawCount >= LISTING_FETCH_LIMIT ? showcases.rows.length : Infinity;
      // Listings: real (non-sample, non-fixture) listings by external owners, created in range.
      const listings = showcases
        ? countListingsInRange(showcases.rows, {
          since,
          now,
          matchesInternal: matches,
          // Lower bound when the newest-first page was full and the range reaches past it.
          fetchLimit,
        })
        : { count: null, capped: false };

      let previous = null;
      let series = null;
      let usersInRange = null;
      if (since) {
        const allUsers = await filterAdminRecords(people.data.users);
        const sinceMs = Date.parse(since);
        usersInRange = allUsers.filter((u) => {
          const t = Date.parse(userSignupTime(u));
          return Number.isFinite(t) && t >= sinceMs && t <= now.getTime();
        });
        // Same visibility rule as buildAdminUserMetrics: signed up, not internal.
        const external = allUsers.filter((u) => u && u.role !== 'visitor' && !matches(u));
        const role = (r) => external.filter((u) => u.role === r);
        const extListings = showcases ? showcases.rows.filter((s) => isExternalListing(s, matches)) : null;
        const listingTime = (s) => s?.created_date;
        // A previous-period listing count is honest only if the fetched page reaches back past it.
        const listingsPrevCapped = showcases
          ? countListingsInRange(showcases.rows, { since: prev?.start.toISOString(), now, matchesInternal: matches, fetchLimit }).capped
          : true;
        const sparkCapped = showcases
          ? countListingsInRange(showcases.rows, { since: sparkStart.toISOString(), now, matchesInternal: matches, fetchLimit }).capped
          : true;
        if (prev) {
          previous = {
            label: prev.label,
            signedUpUsers: countInWindow(external, userSignupTime, prev.start, prev.end),
            buyers: countInWindow(role('buyer'), userSignupTime, prev.start, prev.end),
            realtors: countInWindow(role('realtor'), userSignupTime, prev.start, prev.end),
            listings: extListings && !listingsPrevCapped && !listings.capped
              ? countInWindow(extListings, listingTime, prev.start, prev.end)
              : null,
          };
        }
        const day = { days: sparkDays, now };
        series = {
          signups: dailyCounts(external, userSignupTime, day),
          buyers: dailyCounts(role('buyer'), userSignupTime, day),
          realtors: dailyCounts(role('realtor'), userSignupTime, day),
          listings: extListings && !sparkCapped ? dailyCounts(extListings, listingTime, day) : null,
        };
      }

      // Listing-status donut (current state): same 500-row Showcase page, internal + samples excluded.
      const listingStatusMix = showcases
        ? buildListingStatusMix(showcases.rows, matches, { fetchLimit: LISTING_FETCH_LIMIT, rawCount: showcases.rawCount })
        : null;

      return {
        ...totals.data,
        listingStatusMix,
        listings: listings.count,
        listingsCapped: listings.capped,
        since: since || null,
        previous,
        series,
        people: since ? buildAdminUserMetrics({
          visitors: totals.data.visitors, users: usersInRange, internalRules,
        }) : null,
      };
    },
    staleTime: 60_000,
    retry: false,
  });
}
