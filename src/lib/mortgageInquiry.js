import { base44 } from '@/api/base44Client';

/**
 * Records a buyer's "reveal" of a mortgage comparison as a lead inquiry so the
 * realtor/operator dashboard is notified that a buyer is seriously evaluating
 * (and financing) a specific listing.
 */
export async function submitMortgageInquiry(user, item) {
  const email = user?.email;
  const name = user?.full_name || user?.email || 'Buyer';
  if (!email) throw new Error('Sign in to submit your inquiry.');
  const listingLabel = item?.title || item?.address || 'a listing';
  const note = `Requested mortgage comparison reveal for ${listingLabel}${
    item?.url ? ` (${item.url})` : ''
  }`;

  let existing = null;
  try {
    const rows = await base44.entities.BuyerLead.filter({ email });
    existing = Array.isArray(rows) ? rows[0] : null;
  } catch {
    existing = null;
  }

  const intentBump = 65;

  if (existing) {
    return base44.entities.BuyerLead.update(existing.id, {
      buyer_intent_score: Math.max(existing.buyer_intent_score || 0, intentBump),
      purchase_readiness: 'Evaluating',
      last_activity: new Date().toISOString(),
      ai_key_priorities: note,
      property_viewed: listingLabel,
    });
  }

  return base44.entities.BuyerLead.create({
    lead_name: name,
    email,
    property_viewed: listingLabel,
    status: 'New',
    purchase_readiness: 'Evaluating',
    buyer_intent_score: intentBump,
    ai_key_priorities: note,
    first_touch_source: 'Direct Link',
    last_touch_source: 'Direct Link',
    first_visit_at: new Date().toISOString(),
    last_activity: new Date().toISOString(),
    number_of_visits: 1,
  });
}