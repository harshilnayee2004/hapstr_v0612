import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { detectUrlType, normalizeUrl } from './listingUrlHistory.ts';

/**
 * Upsert a persistent ListingURLHistory record for the calling realtor.
 * Dedups by realtor_id + normalized_url so the same URL submitted multiple
 * times only ever produces one history row (last_seen_at bumped).
 *
 * Body: { url, source, showcase_id?, showcase_token?, property_id?, url_type? }
 * The record is owned by the realtor (created_by_id == realtor_id) and is NOT
 * tied to the Showcase lifecycle — showcase_id is a nullable reference.
 */
export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const url = String(body.url || '').trim();
    if (!url) return Response.json({ error: 'url is required' }, { status: 400 });

    const source = String(body.source || 'other');
    const showcaseId = body.showcase_id ? String(body.showcase_id) : '';
    const showcaseToken = body.showcase_token ? String(body.showcase_token) : '';
    const propertyId = body.property_id ? String(body.property_id) : '';
    const urlType: string = body.url_type
      ? String(body.url_type)
      : detectUrlType(url);
    const normalized = normalizeUrl(url, urlType);
    const realtorId = user.id;
    const now = new Date().toISOString();

    const existing = await base44.entities.ListingURLHistory.filter(
      { realtor_id: realtorId, normalized_url: normalized },
      '-updated_date',
      5,
    );

    if (existing.length > 0) {
      const rec = existing[0];
      const patch: Record<string, unknown> = { last_seen_at: now };
      if (showcaseId && !rec.showcase_id) patch.showcase_id = showcaseId;
      if (showcaseToken && !rec.showcase_token) patch.showcase_token = showcaseToken;
      if (propertyId && !rec.property_id) patch.property_id = propertyId;
      if (Object.keys(patch).length > 1) {
        await base44.entities.ListingURLHistory.update(rec.id, patch);
      }
      return Response.json({ ok: true, id: rec.id, updated: true });
    }

    const created = await base44.entities.ListingURLHistory.create({
      realtor_id: realtorId,
      property_id: propertyId,
      showcase_id: showcaseId,
      showcase_token: showcaseToken,
      url,
      normalized_url: normalized,
      url_type: urlType,
      source,
      status: 'active',
      last_seen_at: now,
    });
    return Response.json({ ok: true, id: created.id, updated: false });
  } catch (error) {
    return Response.json(
      { error: error?.message || 'record failed' },
      { status: 500 },
    );
  }
}