import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const DEV_ACCOUNT_EMAILS = [
  'hapstrca@gmail.com',
  'xiangke.cao@gmail.com',
  'mondayisnotblue@gmail.com',
  'hapstre@gmail.com',
  'taiwanesekaiyin@gmail.com',
  'letmehelpyou@hapstr.xyz',
].map((e) => e.toLowerCase());

function isDevAccountEmail(email?: string | null): boolean {
  if (!email) return false;
  return DEV_ACCOUNT_EMAILS.includes(String(email).trim().toLowerCase());
}

const ALLOWED_FIELDS = [
  'event_type', 'session_id', 'listing_id', 'realtor_id', 'brokerage_id',
  'latitude', 'longitude', 'city', 'country', 'state', 'neighborhood', 'postal_code',
  'property_type', 'price', 'bedrooms', 'weight', 'duration_sec', 'intent_score',
  'room', 'search_query', 'platform', 'device',
];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();

    if (!body?.event_type) {
      return Response.json({ error: 'event_type is required' }, { status: 400 });
    }

    const user = await base44.auth.me().catch(() => null);
    const email = user?.email || body.user_email || '';

    // Silently skip internal/developer traffic — never store it.
    if (isDevAccountEmail(email)) {
      return Response.json({ ok: true, skipped: true });
    }

    const payload: Record<string, unknown> = {
      user_id: user?.id || '',
      user_email: email,
    };
    for (const field of ALLOWED_FIELDS) {
      if (body[field] !== undefined && body[field] !== null && body[field] !== '') {
        payload[field] = body[field];
      }
    }

    const svc = base44.asServiceRole;
    await svc.entities.HeatmapEvent.create(payload);

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error?.message || 'Failed to record event' }, { status: 500 });
  }
});