import { secrets } from 'base44:runtime';

/**
 * Texts an invite to the phone number the buyer typed at the open house, so the
 * invitee can tap through into this home's workspace discussion. Uses Twilio SMS.
 *
 * Payload: { phone, invite_link, inviter_name, invitee_name, property }
 */
export default async function(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const { phone, invite_link, inviter_name, invitee_name, property } = body || {};

    if (!phone || !invite_link) {
      return Response.json({ error: 'phone and invite_link are required' }, { status: 400 });
    }

    // Basic phone normalization → E.164-ish
    const digits = String(phone).replace(/[^0-9]/g, '');
    if (digits.length < 8) {
      return Response.json({ error: 'Please enter a valid phone number' }, { status: 400 });
    }
    const to = String(phone).trim().startsWith('+') ? String(phone).replace(/[^0-9+]/g, '') : '+' + digits;

    // Only ever link back into this app — never let a caller text an arbitrary URL.
    let hostname = '';
    try {
      hostname = new URL(String(invite_link)).hostname;
    } catch {
      hostname = '';
    }
    const isOwnHost = hostname === 'localhost'
      || hostname === 'hapstr.xyz'
      || hostname.endsWith('.hapstr.xyz')
      || hostname.endsWith('.base44.app');
    if (!isOwnHost) {
      return Response.json({ error: 'Invalid invite link' }, { status: 400 });
    }

    const accountSid = secrets.get('TWILIO_ACCOUNT_SID');
    const authToken = secrets.get('TWILIO_AUTH_TOKEN');
    const fromNumber = secrets.get('TWILIO_FROM_NUMBER');
    if (!accountSid || !authToken || !fromNumber) {
      return Response.json({ error: 'Messaging is not configured yet' }, { status: 503 });
    }

    const who = String(inviter_name || 'A home buyer').slice(0, 60);
    const guest = String(invitee_name || '').slice(0, 40);
    const place = String(property || 'this home').slice(0, 80);
    const message = `${guest ? `Hi ${guest}, ` : ''}${who} invited you to join ${place} on HapSTR — tour the home and discuss it together: ${invite_link}`;

    const authHeader = btoa(`${accountSid}:${authToken}`);
    const twilioRes = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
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
      const errText = await twilioRes.text();
      return Response.json({ error: 'Could not send message', details: errText }, { status: 502 });
    }

    return Response.json({ ok: true, to });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}