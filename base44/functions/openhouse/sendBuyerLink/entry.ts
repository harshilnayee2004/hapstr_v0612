import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { secrets } from 'base44:runtime';

/**
 * Texts a buyer a link to their open house (private album if available, else
 * the wall) so they can revisit their photos & notes after closing the browser.
 * Uses Twilio SMS. Works for both authenticated buyers and guests.
 *
 * Payload: { phone, link, buyer_name }
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { phone, link, buyer_name } = body || {};

    if (!phone || !link) {
      return Response.json({ error: 'phone and link are required' }, { status: 400 });
    }

    // Basic phone normalization → E.164-ish
    const digits = String(phone).replace(/[^0-9]/g, '');
    if (digits.length < 8) {
      return Response.json({ error: 'Please enter a valid phone number' }, { status: 400 });
    }
    const to = String(phone).trim().startsWith('+') ? String(phone).replace(/[^0-9+]/g, '') : '+' + digits;

    const accountSid = String(secrets.get('TWILIO_ACCOUNT_SID') || '').trim();
    const authToken = String(secrets.get('TWILIO_AUTH_TOKEN') || '').trim();
    const fromNumber = String(secrets.get('TWILIO_FROM_NUMBER') || '').trim();
    if (!/^AC[0-9a-f]{32}$/i.test(accountSid) || !/^[0-9a-f]{32}$/i.test(authToken) || !/^\+[1-9]\d{7,14}$/.test(fromNumber)) {
      return Response.json({ ok: false, code: 'SMS_CONFIGURATION_INVALID', error: 'Text messaging is unavailable because the SMS service settings are invalid. The app owner needs to update the Twilio account credentials and sending number.' }, { status: 503 });
    }

    const message = `HapSTR: Come back to your open house photos & notes anytime: ${link}`;

    const authHeader = btoa(`${accountSid}:${authToken}`);
    const twilioRes = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          To: to,
          From: fromNumber,
          Body: message,
        }).toString(),
      }
    );

    if (!twilioRes.ok) {
      const failure = await twilioRes.json().catch(() => ({}));
      const messages = {
        20003: 'The SMS service could not authenticate. The app owner needs to update the Twilio credentials.',
        21211: 'Please enter a valid mobile number including its country code.',
        21608: 'This number must be verified in Twilio before the trial account can send to it.',
        21610: 'This phone number has opted out of messages from this sender.',
        21606: 'The configured sending number cannot send SMS. The app owner needs to select an SMS-enabled Twilio number.',
        21408: 'SMS delivery to this country is not enabled in Twilio.'
      };
      console.error('Tour link SMS rejected', { status: twilioRes.status, code: failure.code });
      return Response.json({ ok: false, code: failure.code, error: messages[failure.code] || 'The SMS provider rejected this message. Please try again later.' }, { status: 502 });
    }

    // Best-effort: persist the phone on the buyer's BuyerLead if they're signed in.
    try {
      const me = await base44.auth.me();
      if (me?.email) {
        const leads = await base44.entities.BuyerLead.filter({ email: me.email }, '-created_date', 5);
        for (const lead of leads || []) {
          if (!lead.phone) {
            await base44.entities.BuyerLead.update(lead.id, { phone: to, social_whatsapp: to }).catch(() => {});
          }
        }
      }
    } catch {
      // guest user — nothing to persist, the SMS is the deliverable
    }

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}