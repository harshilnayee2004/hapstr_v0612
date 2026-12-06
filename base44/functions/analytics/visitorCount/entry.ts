import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

/**
 * Public endpoint: returns the count of unique visitors who have landed on
 * the platform (distinct `visitor_id` across SiteTrafficEvent). Powers the
 * real-time social-proof number on the landing hero.
 */
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;

    const visitors = new Set<string>();
    const limit = 5000;
    let skip = 0;
    let hasMore = true;
    let pages = 0;
    const maxPages = 20; // safety cap (~100k events)

    while (hasMore && pages < maxPages) {
      const batch = await svc.entities.SiteTrafficEvent.list(
        '-visited_at',
        limit,
        skip,
        ['visitor_id'],
      );
      const rows = Array.isArray(batch) ? batch : [];
      for (const row of rows) {
        const vid = String(row.visitor_id || '').trim();
        if (vid) visitors.add(vid);
      }
      if (rows.length < limit) {
        hasMore = false;
      } else {
        skip += limit;
      }
      pages += 1;
    }

    return Response.json({ count: visitors.size });
  } catch (error) {
    return Response.json(
      { error: error?.message || 'Failed to count visitors' },
      { status: 500 },
    );
  }
}