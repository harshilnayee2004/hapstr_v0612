import { base44 } from '@/api/base44Client';

/**
 * Best-effort persistent record of a realtor-submitted URL. Never throws —
 * recording is a side-concern and must not break the host flow (publish/share).
 * The backend dedups by realtor + normalized URL and owns the record's lifecycle
 * independent of any Showcase.
 */
export async function recordListingUrl({
  url,
  source = 'other',
  showcaseId = '',
  showcaseToken = '',
  propertyId = '',
  urlType = '',
}) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return;
  try {
    await base44.functions.invoke('listingHistory/record', {
      url: trimmed,
      source,
      showcase_id: showcaseId,
      showcase_token: showcaseToken,
      property_id: propertyId,
      url_type: urlType,
    });
  } catch {
    /* best-effort: guests / network failures must not break the flow */
  }
}

/** Fetch the calling realtor's listing URL history. */
export async function fetchListingHistory({ includeArchived = false } = {}) {
  const res = await base44.functions.invoke('listingHistory/list', {
    include_archived: includeArchived,
  });
  return res?.data?.rows || [];
}

/** Admin: fetch a specific realtor's history, or all realtors' history. */
export async function fetchListingHistoryAdmin({ realtorId = 'all', includeArchived = false } = {}) {
  const res = await base44.functions.invoke('listingHistory/list', {
    realtor_id: realtorId,
    include_archived: includeArchived,
  });
  return res?.data?.rows || [];
}

/** Admin: run the one-time backfill migration. Returns { ok, stats }. */
export async function runListingHistoryMigration() {
  const res = await base44.functions.invoke('listingHistory/migrate', {});
  return res?.data || { ok: false, error: 'No response' };
}