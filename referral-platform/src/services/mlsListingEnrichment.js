/**
 * Enrich a Zillow / Redfin / Realtor / MLS listing URL with live property +
 * listing-agent details via Base44 InvokeLLM + internet context.
 */

import { base44 } from '@/api/base44Client';

const LISTING_SCHEMA = {
  type: 'object',
  properties: {
    address: { type: 'string' },
    city: { type: 'string' },
    state: { type: 'string' },
    zip: { type: 'string' },
    list_price: { type: 'number' },
    beds: { type: 'number' },
    baths: { type: 'number' },
    sqft: { type: 'number' },
    property_type: { type: 'string' },
    mls_number: { type: 'string', description: 'MLS / listing ID if published' },
    mls_board: { type: 'string', description: 'MLS board name if known' },
    status: { type: 'string' },
    listing_agent_name: { type: 'string' },
    listing_agent_brokerage: { type: 'string' },
    listing_agent_phone: { type: 'string' },
    listing_agent_email: { type: 'string' },
    listing_agent_license: { type: 'string' },
    listing_agent_profile_url: { type: 'string' },
    summary: { type: 'string', description: '1-2 sentence property summary' },
    confidence: { type: 'number', description: '0-100 confidence in extracted facts' },
    source_notes: { type: 'string' },
  },
  required: ['confidence'],
};

/**
 * @param {string} listingUrl
 * @returns {Promise<object>} normalized MLS / listing details
 */
export async function enrichListingFromUrl(listingUrl) {
  const url = String(listingUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error('A valid listing URL is required');
  }

  const prompt = `You are a real-estate listing researcher. Use live web context for this listing URL:

${url}

Extract the property details and the LISTING AGENT (not the buyer's agent) as published on Zillow, Redfin, Realtor.com, brokerage sites, or MLS public pages.

Rules:
- Prefer facts visible on the listing page or linked agent bio.
- Include MLS number / board when shown.
- Do not invent an agent. If the listing agent is not findable, leave agent fields empty and lower confidence.
- list_price should be a number in USD (no currency symbols).
- Return structured JSON only.`;

  const raw = await base44.integrations.Core.InvokeLLM({
    prompt,
    add_context_from_internet: true,
    response_json_schema: LISTING_SCHEMA,
  });

  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Listing enrichment returned an unexpected payload');
  }

  return {
    ...parsed,
    listing_url: url,
    list_price: Number(parsed.list_price) || undefined,
    beds: Number(parsed.beds) || undefined,
    baths: Number(parsed.baths) || undefined,
    sqft: Number(parsed.sqft) || undefined,
    confidence: Math.max(0, Math.min(100, Number(parsed.confidence) || 0)),
  };
}

/**
 * Apply enriched listing fields onto a referral form draft.
 */
export function applyListingEnrichmentToForm(form, enrichment) {
  if (!enrichment) return form;
  return {
    ...form,
    address: form.address || enrichment.address || form.address,
    city: form.city || enrichment.city || form.city,
    state: form.state || enrichment.state || form.state,
    zip: form.zip || enrichment.zip || form.zip,
    estimated_value:
      form.estimated_value ||
      (enrichment.list_price ? String(enrichment.list_price) : form.estimated_value),
    bedrooms:
      form.bedrooms || (enrichment.beds != null ? String(enrichment.beds) : form.bedrooms),
    bathrooms:
      form.bathrooms || (enrichment.baths != null ? String(enrichment.baths) : form.bathrooms),
    property_type: form.property_type || enrichment.property_type || form.property_type,
    preferred_market:
      form.preferred_market ||
      [enrichment.city, enrichment.state].filter(Boolean).join(', ') ||
      form.preferred_market,
    notes: [
      form.notes,
      enrichment.summary,
      enrichment.mls_number ? `MLS# ${enrichment.mls_number}` : '',
      enrichment.mls_board ? `MLS board: ${enrichment.mls_board}` : '',
      enrichment.listing_agent_name
        ? `Listing agent: ${enrichment.listing_agent_name}${
            enrichment.listing_agent_brokerage ? ` · ${enrichment.listing_agent_brokerage}` : ''
          }${enrichment.listing_agent_license ? ` · Lic ${enrichment.listing_agent_license}` : ''}`
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

/**
 * Boost / surface agents that match the MLS listing agent identity.
 */
export function rankMatchesWithListingAgent(matches, enrichment) {
  if (!enrichment?.listing_agent_name || !Array.isArray(matches)) return matches;
  const needle = enrichment.listing_agent_name.toLowerCase().trim();
  const brokerage = (enrichment.listing_agent_brokerage || '').toLowerCase().trim();

  return [...matches]
    .map((m) => {
      const name = (m.agent?.full_name || '').toLowerCase();
      const broker = (m.agent?.brokerage || '').toLowerCase();
      let boost = 0;
      let tag = null;
      if (needle && name && (name.includes(needle) || needle.includes(name))) {
        boost += 18;
        tag = 'MLS listing agent match';
      } else if (brokerage && broker && broker.includes(brokerage.split(' ')[0])) {
        boost += 6;
        tag = 'Same brokerage as listing';
      }
      if (!boost) return m;
      return {
        ...m,
        match_score: Math.min(99, (m.match_score || 0) + boost),
        reasons: tag ? [tag, ...(m.reasons || [])] : m.reasons,
        mls_listing_agent: Boolean(tag?.startsWith('MLS')),
      };
    })
    .sort((a, b) => (b.match_score || 0) - (a.match_score || 0))
    .map((m, i) => ({ ...m, rank: i + 1 }));
}
