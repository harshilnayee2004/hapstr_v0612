import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import {
  buildSharePath,
  detectUrlType,
  normalizeUrl,
} from './listingUrlHistory.ts';

/**
 * Admin-only one-time backfill. Reconciles existing data into the persistent
 * ListingURLHistory layer WITHOUT deleting or rewriting source records:
 *
 * 1. Every Showcase with an mls_link  -> pasted_url history (owner = created_by_id).
 * 2. Every TrackableLink               -> share-link history (owner resolved via
 *    its Showcase.created_by_id; if the Showcase is gone, owner is unknown and
 *    the record is kept with status='orphaned').
 *
 * Idempotent: skips normalized URLs already present for a realtor.
 */
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Admin only' }, { status: 403 });
    }
    const svc = base44.asServiceRole;

    const stats = {
      showcases_scanned: 0,
      trackable_scanned: 0,
      history_created: 0,
      orphaned: 0,
    };

    // Index existing showcases for TrackableLink ownership resolution.
    const showcases = await svc.entities.Showcase.list('-created_date', 500, 0);
    const showcaseById = new Map<string, any>();
    for (const sc of showcases) showcaseById.set(sc.id, sc);

    // 1. Showcases -> listing URL history
    for (const sc of showcases) {
      stats.showcases_scanned++;
      const url = String(sc.mls_link || '').trim();
      if (!url) continue;
      const realtorId = String(sc.created_by_id || '');
      const urlType = detectUrlType(url);
      const normalized = normalizeUrl(url, urlType);
      const existing = await svc.entities.ListingURLHistory.filter(
        { realtor_id: realtorId, normalized_url: normalized },
        '-created_date',
        5,
      );
      if (existing.length > 0) continue;
      await svc.entities.ListingURLHistory.create({
        realtor_id: realtorId,
        showcase_id: sc.id,
        showcase_token: String(sc.share_token || ''),
        url,
        normalized_url: normalized,
        url_type: urlType,
        source: 'pasted_url',
        status: sc.status === 'archived' ? 'archived' : 'active',
        last_seen_at: sc.updated_date || sc.created_date,
      });
      stats.history_created++;
    }

    // 2. TrackableLinks -> share-link history
    const links = await svc.entities.TrackableLink.list('-created_date', 500, 0);
    for (const tl of links) {
      stats.trackable_scanned++;
      const token = String(tl.showcase_token || '');
      const slug = String(tl.slug || '');
      if (!token && !slug) continue;
      const normalized = `hapstr:${token}:${slug}`;
      const sc = tl.showcase_id ? showcaseById.get(tl.showcase_id) : null;
      const realtorId = sc ? String(sc.created_by_id || '') : '';
      const existing = await svc.entities.ListingURLHistory.filter(
        { realtor_id: realtorId, normalized_url: normalized },
        '-created_date',
        5,
      );
      if (existing.length > 0) continue;
      const platform = String(tl.platform || 'other');
      const source =
        platform === 'qr' ? 'qr' : platform === 'email' ? 'email' : 'share_modal';
      await svc.entities.ListingURLHistory.create({
        realtor_id: realtorId,
        showcase_id: String(tl.showcase_id || ''),
        showcase_token: token,
        url: buildSharePath(token, slug),
        normalized_url: normalized,
        url_type: 'Hapstr',
        source,
        status: sc
          ? sc.status === 'archived'
            ? 'archived'
            : 'active'
          : 'orphaned',
        last_seen_at: tl.last_clicked_at || tl.created_date,
      });
      if (!sc) stats.orphaned++;
      else stats.history_created++;
    }

    return Response.json({ ok: true, stats });
  } catch (error) {
    return Response.json(
      { error: error?.message || 'migration failed' },
      { status: 500 },
    );
  }
}