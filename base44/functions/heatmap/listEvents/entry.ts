import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const DEV_ACCOUNT_EMAILS = [
  'hapstrca@gmail.com',
  'xiangke.cao@gmail.com',
  'icewaterspicy@gmail.com',
  'mondayisnotblue@gmail.com',
  'hapstre@gmail.com',
  'taiwanesekaiyin@gmail.com',
  'letmehelpyou@hapstr.xyz',
].map((e) => e.toLowerCase());

function isDevAccountEmail(email?: string | null): boolean {
  if (!email) return false;
  return DEV_ACCOUNT_EMAILS.includes(String(email).trim().toLowerCase());
}

const PLATFORM_ADMIN_EMAIL = 'hapstrca@gmail.com';

function normalizeEmail(email?: string | null): string {
  return String(email || '').trim().toLowerCase();
}

/** Minimal, self-contained admin-team check (functions can't share code across folders). */
async function requireTeamAccess(user: Record<string, unknown>, svc: Record<string, any>) {
  const email = normalizeEmail(user.email as string);
  if (email === PLATFORM_ADMIN_EMAIL || user.role === 'admin') return;

  const members = await svc.entities.AdminTeamMember.filter({ email }).catch(() => []);
  const member = (members || [])[0];
  if (!member || member.status === 'deleted' || member.status === 'suspended') {
    throw new Error('Admin access required');
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    if (body.scope !== 'admin') {
      return Response.json({ error: 'Realtor heatmap has been removed' }, { status: 410 });
    }
    const svc = base44.asServiceRole;
    await requireTeamAccess(user, svc);

    const rawEvents = await svc.entities.HeatmapEvent.list('-created_date', 3000).catch(() => []);
    let events = (Array.isArray(rawEvents) ? rawEvents : []).filter(
      (e: Record<string, unknown>) => !isDevAccountEmail(e.user_email as string),
    );


    const listingIds = new Set(events.map((e: Record<string, unknown>) => e.listing_id).filter(Boolean));

    const rawShowcases = await svc.entities.Showcase.list('-created_date', 500).catch(() => []);
    let showcases = (Array.isArray(rawShowcases) ? rawShowcases : []).filter(
      (s: Record<string, unknown>) => listingIds.has(s.id),
    );

    return Response.json({
      events,
      showcases: showcases.map((s: Record<string, unknown>) => ({
        id: s.id,
        title: s.title,
        address: s.address,
        price: s.price,
        property_type: s.property_type,
        bedrooms: s.beds,
        realtor_id: s.created_by_id,
        lat: s.lat,
        lng: s.lng,
      })),
    });
  } catch (error) {
    const message = error?.message || 'Failed to list heatmap events';
    const status = message === 'Unauthorized' ? 401 : message.includes('Admin access') ? 403 : 500;
    return Response.json({ error: message }, { status });
  }
});