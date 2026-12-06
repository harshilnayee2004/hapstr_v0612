import { base44 } from '@/api/base44Client';
import { queryClientInstance } from '@/lib/query-client';
import { isMockAdminRecord, MOCK_LISTING_URL_PATTERN } from '@/features/admin/data/adminRecordProvenance';

// One shared, short-lived inventory for admin tables, search and reports.
async function excludedListings() {
  return queryClientInstance.fetchQuery({
    queryKey: ['admin', 'excluded-fixture-listings'],
    staleTime: 30_000,
    queryFn: async () => {
      const query = { $or: [
        { is_sample: true },
        { mls_link: { $regex: MOCK_LISTING_URL_PATTERN, $options: 'i' } },
        { realtor_name: 'Alex Agent' },
        { realtor_email: 'alex.agent@example.com' },
        { description: { $regex: 'Sample listing details', $options: 'i' } },
        { address: { $regex: '123 Demo Street', $options: 'i' } },
      ] };
      const records = [];
      let cursor;
      do {
        const page = await base44.entities.Showcase.filter(query, { limit: 100, cursor });
        records.push(...page.items);
        cursor = page.has_more ? page.next_cursor : null;
      } while (cursor);
      return records;
    },
  });
}

export default async function filterAdminRecords(rows = []) {
  const fixtures = await excludedListings();
  const ids = new Set(fixtures.map((row) => row.id));
  const tokens = fixtures.map((row) => row.share_token).filter(Boolean);
  return rows.filter((row) => !isMockAdminRecord(row)
    && !ids.has(row.id) && !ids.has(row.showcase_id) && !ids.has(row.listing_id)
    && !tokens.some((token) => row.showcase_token === token || row.share_token === token
      || String(row.url || '').includes(`/workspace/${token}`)
      || String(row.url || '').includes(`/view/${token}`)));
}