import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { buildFolderStats, isJunkPlace, parseLocation } from './aggregate.js';

/**
 * Admin → Folders: OpenHouseAlbum engagement + listing place.
 * Thumbs are NOT signed on the critical path — pass albumIds to sign lazily.
 */

const PLATFORM_ADMIN_EMAILS = [
  'hapstrca@gmail.com',
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());
const READ_LIMIT = 1500;

async function requireAdmin(user: { email?: string | null }, svc: any) {
  const email = String(user?.email || '').trim().toLowerCase();
  if (PLATFORM_ADMIN_EMAILS.includes(email)) return;

  const rows = await svc.entities.AdminTeamMember.filter({ email }, '-created_date', 10).catch(() => []);
  const member = (Array.isArray(rows) ? rows : []).find(
    (m: { status?: string }) => m.status !== 'deleted' && m.status !== 'suspended',
  );
  if (member && (member.status === 'active' || member.status === 'invited')) return;

  const err = new Error('Admin access required') as Error & { status?: number };
  err.status = 403;
  throw err;
}

function asArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function cleanField(value: unknown): string | null {
  const t = String(value ?? '').trim();
  if (!t || isJunkPlace(t)) return null;
  return t;
}

function placeFromShowcase(s: Record<string, unknown> | undefined): string | null {
  if (!s) return null;
  const city = cleanField(s.city);
  if (city) return city;
  const fromAddress = parseLocation(String(s.address || ''));
  if (fromAddress) return fromAddress;
  const addr = String(s.address || '').trim();
  if (addr.includes(',')) {
    const parts = addr.split(',').map((p) => p.trim()).filter(Boolean);
    let last = parts[parts.length - 1] || '';
    if (/^[A-Z]{2}\s*\d{5}/i.test(last) || /^[A-Z]{2}$/i.test(last)) {
      last = parts[parts.length - 2] || '';
    }
    return cleanField(last);
  }
  return null;
}

function mark(timings: Record<string, number>, key: string, started: number) {
  timings[key] = Date.now() - started;
}

export default async function(req: Request): Promise<Response> {
  const t0 = Date.now();
  const timings: Record<string, number> = {};
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    mark(timings, 'authMs', t0);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const svc = base44.asServiceRole;
    await requireAdmin(user, svc);
    mark(timings, 'adminCheckMs', t0);

    let body: { albumIds?: string[]; includeThumbs?: boolean; conversionTotalsOnly?: boolean; since?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    if (body.conversionTotalsOnly === true) {
      if (body.since !== undefined && (typeof body.since !== 'string' || !Number.isFinite(Date.parse(body.since)))) {
        return Response.json({ error: 'Invalid start date' }, { status: 400 });
      }
      const range = body.since ? { $gte: new Date(body.since).toISOString(), $lte: new Date().toISOString() } : null;
      const created = range ? { created_date: range } : {};
      const [folders, workspaces, traffic] = await Promise.all([
        svc.entities.OpenHouseAlbum.count(created),
        svc.entities.Showcase.count({ ...created, is_sample: { $ne: true } }),
        range ? svc.entities.SiteTrafficEvent.aggregate({
          query: { visited_at: range, visitor_id: { $exists: true, $nin: ['', null] } },
          countDistinct: 'visitor_id',
        }) : null,
      ]);
      return Response.json({ folders, workspaces, ...(traffic ? { visitors: traffic.rows[0]?.count_distinct_visitor_id ?? 0 } : {}) });
    }
    const thumbAlbumIds = [...new Set(
      (Array.isArray(body.albumIds) ? body.albumIds : [])
        .map((id) => String(id || '').trim())
        .filter(Boolean),
    )].slice(0, 24);
    const wantThumbs = body.includeThumbs === true || thumbAlbumIds.length > 0;

    const tList = Date.now();
    const [albums, photos, messages, openHouses, showcases] = await Promise.all([
      svc.entities.OpenHouseAlbum.list('-created_date', READ_LIMIT).catch(() => []),
      svc.entities.OpenHousePhoto.list('-created_date', READ_LIMIT).catch(() => []),
      svc.entities.TourChatMessage.list('-created_date', Math.min(READ_LIMIT, 1000)).catch(() => []),
      svc.entities.OpenHouse.list('-created_date', READ_LIMIT).catch(() => []),
      svc.entities.Showcase.list('-created_date', READ_LIMIT).catch(() => []),
    ]);
    mark(timings, 'entityListMs', tList);

    const albumList = asArray(albums);
    const openHouseList = asArray(openHouses);
    const showcaseList = asArray(showcases);
    const photoList = asArray(photos);

    const tAgg = Date.now();
    const openHouseById = new Map(openHouseList.map((oh) => [String(oh.id), oh]));
    const showcaseById = new Map(showcaseList.map((s) => [String(s.id), s]));

    const locationByAlbumId: Record<string, string | null> = {};
    const geoByAlbumId: Record<string, { country?: string; state?: string; city?: string }> = {};

    for (const album of albumList) {
      const ohId = String(album.open_house_id || '');
      const oh = ohId ? openHouseById.get(ohId) : undefined;
      const showcaseId = oh ? String(oh.showcase_id || '') : '';
      const showcase = showcaseId ? showcaseById.get(showcaseId) : undefined;
      const place = placeFromShowcase(showcase);
      if (place) locationByAlbumId[String(album.id)] = place;
      if (showcase) {
        const country = cleanField(showcase.country) || undefined;
        const state = cleanField(showcase.state) || undefined;
        const city = cleanField(showcase.city) || place || undefined;
        if (country || state || city) {
          geoByAlbumId[String(album.id)] = { country, state, city };
        }
      }
    }

    const stats = buildFolderStats(
      albumList as any,
      photoList as any,
      asArray(messages) as any,
      Date.now(),
      { locationByAlbumId, geoByAlbumId },
    );
    mark(timings, 'aggregateMs', tAgg);

    // Prefer public https URLs without signing (cheap). Only sign file_uri when asked.
    const candidatesByAlbum = new Map<string, Record<string, unknown>[]>();
    for (const photo of photoList) {
      if (!photo?.album_id || photo.parent_photo_id || photo.parent_note_id) continue;
      if ((photo.media_type || 'image') === 'video') continue;
      const id = String(photo.album_id);
      const list = candidatesByAlbum.get(id) || [];
      if (list.length < 6) {
        list.push(photo);
        candidatesByAlbum.set(id, list);
      }
    }

    async function resolveDisplayUrl(photo: Record<string, unknown>): Promise<string | null> {
      const fileUri = String(photo.file_uri || '').trim();
      const publicUrl = String(photo.image_url || photo.url || '').trim();
      if (!fileUri && !/^https?:\/\//i.test(publicUrl)) return null;

      // Prefer already-public URLs — no signing cost.
      if (/^https?:\/\//i.test(publicUrl)) return publicUrl;

      if (fileUri && wantThumbs) {
        try {
          const { signed_url } = await svc.integrations.Core.CreateFileSignedUrl({
            file_uri: fileUri,
            expires_in: 3600,
          });
          if (signed_url) return String(signed_url);
        } catch {
          // ignore
        }
      }
      return null;
    }

    async function thumbsForAlbum(albumId: string): Promise<string[]> {
      const urls: string[] = [];
      for (const photo of candidatesByAlbum.get(albumId) || []) {
        if (urls.length >= 3) break;
        const url = await resolveDisplayUrl(photo);
        if (url && !urls.includes(url)) urls.push(url);
      }
      return urls;
    }

    const tThumbs = Date.now();
    const rowsNeedingThumbs = new Map<string, { id: string; photoThumbUrls?: string[] }>();
    if (wantThumbs && thumbAlbumIds.length) {
      for (const id of thumbAlbumIds) {
        const row = [...(stats.folders || []), ...(stats.recent || [])]
          .find((r: { id?: string }) => String(r?.id) === id);
        if (row) rowsNeedingThumbs.set(id, row);
      }
    } else if (!wantThumbs) {
      // Fast path: attach public URLs only (no CreateFileSignedUrl) for first page.
      for (const row of [...(stats.recent || []), ...(stats.folders || [])].slice(0, 24)) {
        if (!row?.id) continue;
        const urls: string[] = [];
        for (const photo of candidatesByAlbum.get(String(row.id)) || []) {
          if (urls.length >= 3) break;
          const publicUrl = String(photo.image_url || photo.url || '').trim();
          if (/^https?:\/\//i.test(publicUrl) && !urls.includes(publicUrl)) urls.push(publicUrl);
        }
        row.photoThumbUrls = urls;
      }
    }
    if (rowsNeedingThumbs.size) {
      await Promise.all(
        [...rowsNeedingThumbs.values()].map(async (row) => {
          row.photoThumbUrls = await thumbsForAlbum(String(row.id));
        }),
      );
    }
    mark(timings, 'thumbsMs', tThumbs);
    timings.totalMs = Date.now() - t0;
    console.log('[admin/folderStats] timings', timings);

    return Response.json({
      ...stats,
      generatedAt: new Date().toISOString(),
      timings,
    });
  } catch (error) {
    const status = (error as { status?: number })?.status;
    const message = error instanceof Error ? error.message : 'Failed to load folder stats';
    if (status === 403) {
      return Response.json({ error: message }, { status: 403 });
    }
    if (message.toLowerCase().includes('unauthor') || message.toLowerCase().includes('auth')) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[admin/folderStats]', error);
    return Response.json({ error: 'Failed to load folder stats' }, { status: 500 });
  }
}