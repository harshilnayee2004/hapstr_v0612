import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { geoFromRequest, pickGeo } from './trafficGeo.ts';

const BOT_UA = /bot|crawler|spider|slurp|facebookexternalhit|preview|headless|curl\/|wget|python-requests|scrapy|bingpreview|linkedinbot|twitterbot|slackbot|discordbot|bytespider|gptbot|claudebot|applebot|yandex|semrush|ahrefs|petalbot|duckduckbot/i;

function isBotRequest(req: Request): boolean {
  const ua = req.headers.get('user-agent') || '';
  if (!ua.trim()) return true;
  return BOT_UA.test(ua);
}

type TrafficBody = {
  session_id?: string;
  visitor_id?: string;
  event_type?: 'page_view' | 'interaction' | 'session_end' | 'registration_complete' | 'login';
  path?: string;
  action_label?: string;
  duration_sec?: number;
  traffic_source?: string;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  country?: string;
  state?: string;
  city?: string;
  timezone?: string;
  locale?: string;
  device_type?: string;
  browser_type?: string;
  first_touch?: Record<string, unknown>;
  email?: string;
};

async function backfillSession(
  svc: { entities: { SiteTrafficEvent: { filter: Function; update: Function } } },
  sessionId: string,
  userId: string,
  email: string,
) {
  const prior = await svc.entities.SiteTrafficEvent.filter({ session_id: sessionId }, '-visited_at', 200);
  for (const row of prior || []) {
    if (!row.user_id) {
      await svc.entities.SiteTrafficEvent.update(row.id, {
        user_id: userId,
        email,
      });
    }
  }
}

Deno.serve(async (req) => {
  try {
    // Drop known crawlers / empty UA — do not inflate SiteTrafficEvent or visitor KPIs.
    if (isBotRequest(req)) {
      return Response.json({ ok: true, skipped: 'bot' });
    }

    const base44 = createClientFromRequest(req);
    const body = (await req.json()) as TrafficBody;
    const user = await base44.auth.me().catch(() => null);
    const svc = base44.asServiceRole;
    const now = new Date().toISOString();
    const headerGeo = geoFromRequest(req);
    const geo = pickGeo(headerGeo, body);
    const sessionId = String(body.session_id || '').trim();
    const eventType = body.event_type || 'page_view';

    if (!sessionId) {
      return Response.json({ error: 'session_id is required' }, { status: 400 });
    }

    const phase = user ? 'post_registration' : 'pre_registration';
    const firstTouch = (body.first_touch && typeof body.first_touch === 'object') ? body.first_touch : {};

    const event = {
      session_id: sessionId,
      visitor_id: String(body.visitor_id || '').trim() || undefined,
      user_id: user?.id || undefined,
      email: user?.email || body.email || undefined,
      phase: eventType === 'registration_complete' ? 'pre_registration' : phase,
      event_type: eventType,
      path: body.path || '/',
      action_label: body.action_label || undefined,
      duration_sec: typeof body.duration_sec === 'number' ? body.duration_sec : undefined,
      traffic_source: body.traffic_source || String(firstTouch.traffic_source || '') || undefined,
      referrer: body.referrer || String(firstTouch.referrer || '') || undefined,
      utm_source: body.utm_source || String(firstTouch.utm_source || '') || undefined,
      utm_medium: body.utm_medium || String(firstTouch.utm_medium || '') || undefined,
      utm_campaign: body.utm_campaign || String(firstTouch.utm_campaign || '') || undefined,
      country: geo.country,
      state: geo.state,
      city: geo.city,
      timezone: body.timezone || String(firstTouch.timezone || '') || undefined,
      locale: body.locale || String(firstTouch.locale || '') || undefined,
      device_type: body.device_type || String(firstTouch.device_type || '') || undefined,
      browser_type: body.browser_type || String(firstTouch.browser_type || '') || undefined,
      visited_at: now,
    };

    await svc.entities.SiteTrafficEvent.create(event);

    if (eventType === 'registration_complete' && user) {
      const signupCountry = geo.country || String(firstTouch.country || '') || undefined;
      const signupState = geo.state || String(firstTouch.state || '') || undefined;
      const signupSource = event.traffic_source || String(firstTouch.traffic_source || '') || undefined;
      const signupReferrer = event.referrer || String(firstTouch.referrer || '') || undefined;

      try {
        await base44.auth.updateMe({
          signup_country: signupCountry,
          signup_state: signupState,
          signup_traffic_source: signupSource,
          signup_referrer: signupReferrer,
        });
      } catch {
        /* non-blocking */
      }

      await backfillSession(svc, sessionId, String(user.id), String(user.email || ''));

      await svc.entities.SiteTrafficEvent.create({
        ...event,
        phase: 'post_registration',
        event_type: 'registration_complete',
        user_id: user.id,
        email: user.email,
        visited_at: now,
      });
    }

    if (eventType === 'login' && user) {
      await backfillSession(svc, sessionId, String(user.id), String(user.email || ''));
    }

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error?.message || 'Failed to record traffic' }, { status: 500 });
  }
});