import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const DAY_MS = 24 * 60 * 60 * 1000;
const ALLOWED = new Set(['soft_no', 'guest_tour']);

function normalizeEmail(value: unknown): string {
  return String(value || '').trim().toLowerCase();
}

function day0Content(sequence: string, reopenUrl: string) {
  if (sequence === 'guest_tour') {
    return {
      subject: 'Your HapSTR open-house tour is saved',
      body: [
        'Your private open-house notes and photos are saved.',
        '',
        'Reopen your tour anytime:',
        reopenUrl,
        '',
        "We'll send a couple of short reminders so you don't lose the thread.",
        '',
        '— HapSTR',
      ].join('\n'),
    };
  }
  return {
    subject: 'Your HapSTR sample open house',
    body: [
      'Thanks for hanging onto HapSTR for later.',
      '',
      'Here is a one-click sample open house when you want another look:',
      reopenUrl,
      '',
      "We'll check in once more in a couple of days — no account required.",
      '',
      '— HapSTR',
    ].join('\n'),
  };
}

/**
 * Enroll an email into Day 0 / 2 / 7 drip. Sends Day 0 immediately.
 * Public (no auth) — soft-no capture + guest tour email-to-self.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const body = await req.json().catch(() => ({}));

    const email = normalizeEmail(body?.email);
    const sequence = String(body?.sequence || 'soft_no').trim();
    const reopenUrl = String(body?.reopen_url || '').trim().slice(0, 2000);

    if (!email || !email.includes('@') || email.length > 254) {
      return Response.json({ error: 'Valid email is required' }, { status: 400 });
    }
    if (!ALLOWED.has(sequence)) {
      return Response.json({ error: 'Invalid sequence' }, { status: 400 });
    }
    if (!reopenUrl) {
      return Response.json({ error: 'reopen_url is required' }, { status: 400 });
    }

    const now = new Date();
    const nowIso = now.toISOString();

    const existing = await svc.entities.EmailDrip.filter(
      { email, sequence, status: 'active' },
      '-created_date',
      5,
    ).catch(() => []);
    if ((existing || []).length) {
      return Response.json({ ok: true, deduped: true, drip_id: existing[0].id });
    }

    const drip = await svc.entities.EmailDrip.create({
      email,
      sequence,
      status: 'active',
      step: 0,
      next_send_at: nowIso,
      reopen_url: reopenUrl,
      open_house_token: body?.open_house_token
        ? String(body.open_house_token).slice(0, 80)
        : undefined,
      album_access_token: body?.album_access_token
        ? String(body.album_access_token).slice(0, 120)
        : undefined,
      guest_claim_id: body?.guest_claim_id
        ? String(body.guest_claim_id).slice(0, 128)
        : undefined,
      buyer_lead_id: body?.buyer_lead_id
        ? String(body.buyer_lead_id).slice(0, 64)
        : undefined,
      source_path: body?.source_path
        ? String(body.source_path).slice(0, 200)
        : undefined,
    });

    const content = day0Content(sequence, reopenUrl);
    let day0Sent = false;
    let day0Error: string | null = null;
    try {
      await svc.integrations.Core.SendEmail({
        to: email,
        from_name: 'HapSTR',
        subject: content.subject,
        body: content.body,
      });
      day0Sent = true;
      await svc.entities.EmailDrip.update(drip.id, {
        step: 1,
        day0_sent_at: nowIso,
        next_send_at: new Date(now.getTime() + 2 * DAY_MS).toISOString(),
        last_error: null,
      });
    } catch (err) {
      day0Error = (err as Error)?.message || 'Day 0 send failed';
      await svc.entities.EmailDrip.update(drip.id, { last_error: day0Error }).catch(() => null);
    }

    return Response.json({
      ok: true,
      drip_id: drip.id,
      day0_sent: day0Sent,
      day0_error: day0Error,
    });
  } catch (error) {
    return Response.json({ error: (error as Error)?.message || 'Failed to enroll drip' }, { status: 500 });
  }
});
