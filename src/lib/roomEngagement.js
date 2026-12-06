import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';

/** Bump room_engagement on buyer lead when discussing or pinning a room. */
export async function recordRoomEngagement({
  showcaseId,
  userEmail,
  room = 'general',
  seconds = 30,
}) {
  if (!userEmail || !showcaseId || showcaseId.startsWith('demo-showcase')) return;

  track('room_engagement', { showcase_id: showcaseId, room, seconds });

  try {
    // Only this listing's lead. Falling back to any lead for the email credited
    // room time and intent to a different listing.
    const leads = await base44.entities.BuyerLead.filter({
      email: userEmail,
      showcase_id: showcaseId,
    });
    const lead = leads[0];
    if (!lead) return;

    const engagement = { ...(lead.room_engagement || {}) };
    engagement[room] = (engagement[room] || 0) + seconds;

    await base44.entities.BuyerLead.update(lead.id, {
      room_engagement: engagement,
      last_activity: new Date().toISOString(),
      buyer_intent_score: Math.min(100, (lead.buyer_intent_score || 50) + 2),
    });
  } catch {
    // best-effort
  }
}
