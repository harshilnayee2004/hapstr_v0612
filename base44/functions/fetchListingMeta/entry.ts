import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  geocodeAddress,
  hasGoogleGeocoder,
  hasMinimalListingData,
  isBlockedPage,
  isDirectImageUrl,
  mapLlmListingResult,
  mergeListingData,
  needsFieldEnrichment,
  parseAddressFromListingUrl,
  parseListingHtml,
  type ParsedListing,
} from './listingParser.ts';

const FETCH_TIMEOUT_MS = 15000;

/** When HTML scrape is blocked, recover gallery photos via Jina (gallery CDN only). */
async function fetchRemoteOgImage(listingUrl: string): Promise<string | null> {
  const attempts: Array<() => Promise<string | null>> = [
    async () => {
      // Jina reader — reliable when microlink is rate-limited and Zillow HTML is captcha'd.
      // Collect ALL gallery CDN URLs and prefer large fp/ crops over the first match
      // (first match is often an agent portrait / small social crop).
      const res = await fetch(`https://r.jina.ai/${listingUrl}`, {
        headers: { Accept: 'text/plain' },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) return null;
      const text = await res.text();
      // Only keep Zillow property-gallery tokens (-p_* / -cc_ft_*). Drop -h_* headshots
      // from the "Listing agent matches" carousel and any non-gallery CDN noise.
      const found = new Set<string>();
      for (const m of text.matchAll(/https:\/\/photos\.zillowstatic\.com\/fp\/[a-zA-Z0-9_\-]+\.(?:jpg|jpeg|png|webp)/gi)) {
        const u = m[0];
        if (/-h_[a-z0-9]+\./i.test(u)) continue;
        if (!/-(?:p_[a-z0-9]+|cc_ft_\d+|uncropped_scaled_within_\d+_\d+)\./i.test(u)) continue;
        found.add(u);
      }
      for (const m of text.matchAll(/https:\/\/(?:ssl\.)?cdn-redfin\.com\/photo\/[^\s)"']+/gi)) {
        found.add(m[0].replace(/[),.;]+$/, ''));
      }
      for (const m of text.matchAll(/https:\/\/ap\.rdcpix\.com\/[^\s)"']+/gi)) {
        found.add(m[0].replace(/[),.;]+$/, ''));
      }
      const ranked = [...found]
        .filter((u) => isDirectImageUrl(u))
        .sort((a, b) => {
          const size = (u: string) => {
            const ft = u.match(/-cc_ft_(\d+)/i);
            if (ft) return Number(ft[1]);
            if (/-p_e\./i.test(u)) return 900;
            if (/-p_c\./i.test(u)) return 700;
            if (/uncropped/i.test(u)) return 1200;
            return 400;
          };
          return size(b) - size(a);
        });
      return ranked[0] || null;
    },
    // Intentionally no microlink/cardyb og:image fallback — those often return agent portraits.
  ];

  for (const attempt of attempts) {
    try {
      const image = await attempt();
      if (image) {
        console.log('[fetchListingMeta] og:image recovered jina-first-v1', image.slice(0, 100));
        return image;
      }
    } catch (err) {
      console.warn('[fetchListingMeta] og:image attempt failed', err instanceof Error ? err.message : err);
    }
  }
  return null;
}

const LISTING_TEXT_LLM_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    address: { type: 'string' },
    description: { type: 'string' },
    price: { type: 'string' },
    beds: { type: 'number' },
    baths: { type: 'number' },
    sqft: { type: 'number' },
    lat: { type: 'number' },
    lng: { type: 'number' },
    days_on_market: { type: 'number' },
    listed_date: { type: 'string' },
    property_type: { type: 'string' },
    year_built: { type: 'number' },
    hoa_fee: { type: 'string' },
    last_sold_price: { type: 'number' },
    last_sold_date: { type: 'string' },
    annual_property_tax: { type: 'number' },
    realtor_name: { type: 'string' },
    realtor_photo_url: { type: 'string' },
    realtor_email: { type: 'string' },
    realtor_phone: { type: 'string' },
    realtor_license_info: { type: 'string' },
    cover_photo_url: { type: 'string' },
    photos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          url: { type: 'string' },
        },
      },
    },
    open_house_events: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string' },
          start_time: { type: 'string' },
          end_time: { type: 'string' },
          summary: { type: 'string' },
        },
      },
    },
  },
};

async function fetchHtml(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const fetchRes = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
      },
      redirect: 'follow',
      signal: controller.signal,
    });
    if (!fetchRes.ok) {
      throw new Error(`Failed to fetch listing page (${fetchRes.status})`);
    }
    return await fetchRes.text();
  } finally {
    clearTimeout(timer);
  }
}

function buildLlmPrompt(url: string, partial: ParsedListing): string {
  const site = url.includes('zillow.com') ? 'Zillow'
    : url.includes('realtor.com') ? 'Realtor.com'
    : url.includes('redfin.com') ? 'Redfin'
    : 'this listing site';

  return `You are a real estate listing extractor. Use web search to open this ${site} property listing and extract ALL text-based listing details.

Listing URL: ${url}
${partial.address ? `Address from URL path: ${partial.address}` : ''}
${partial.zpid ? `Zillow zpid: ${partial.zpid}` : ''}
${partial.title ? `Title hint: ${partial.title}` : ''}

Return every text field you can find:
- title: short property headline (e.g. "3BR Single Family Home in Bronx")
- address: full street, city, state, zip
- description: FULL property description from the listing page — copy verbatim, do not summarize
- price: current asking/listing price formatted like "$875,000" (NOT a Zestimate or estimate)
- beds: bedroom count (number)
- baths: bathroom count (number, decimals allowed e.g. 2.5)
- sqft: living area square footage (integer)
- lat / lng: exact property coordinates as decimal numbers
- days_on_market: days on market on the source site
- listed_date: original list date in YYYY-MM-DD if shown
- property_type: e.g. "Condo", "Single Family", "Townhouse"
- year_built: year the property was built (4-digit number)
- hoa_fee: monthly HOA fee formatted like "$889/mo" if listed

Also extract the property's PRIOR SALE / price history (Zillow/Realtor show a "Price history" or "Public records" section with the last sale):
- last_sold_price: the most recent prior sale price in dollars (number, e.g. 676000). Use the last arms-length sale, NOT the current asking/list price.
- last_sold_date: the date of that prior sale in YYYY-MM-DD (or YYYY-MM if only month is shown). Use null if no prior sale is shown.
- annual_property_tax: the property's ANNUAL property tax in dollars as shown on the listing facts (e.g. 8200 for "$8,200/yr"). This is the actual local tax set by the county/jurisdiction — extract the real figure, not an estimate. Use null if not shown.

Also extract the LISTING AGENT (realtor) profile shown on the listing page:
- realtor_name: full name of the listing agent/broker (e.g. "Jane Smith")
- realtor_photo_url: direct image URL of the agent's profile photo (https://…)
- realtor_email: agent contact email if shown
- realtor_phone: agent contact phone number (e.g. "(415) 555-0182")
- realtor_license_info: agent license number / brokerage / license state if shown (e.g. "DRE #01234567 — Keller Williams")

Also extract any SCHEDULED OPEN HOUSE events shown on the listing page (Zillow/Realtor/Redfin show "Open House: Sat Sep 20, 1-3pm"):
- open_house_events: array of upcoming open house tours, each with:
  - date: event date in YYYY-MM-DD
  - start_time: start time in 24h HH:MM
  - end_time: end time in 24h HH:MM
  - summary: the raw text as shown (e.g. "Sat Sep 20, 1:00pm-3:00pm")
  Return an empty array if no open houses are scheduled.

If the listing page has no listed agent, use null for those fields.

Also extract PROPERTY PHOTOS for the listing thumbnail/gallery (critical for Zillow/Realtor/Redfin):
- cover_photo_url: direct HTTPS URL of the primary/hero listing photo (prefer photos.zillowstatic.com, rdcpix.com, cdn-redfin.com, or similar CDN). Not the agent headshot.
- photos: up to 12 property photo objects, each with { url: "https://..." } using direct image URLs from the listing gallery. Put the best exterior/hero shot first.

The agent photo URL must be a real direct image URL. Prefer real CDN photo URLs over page URLs.

Use null for any field you cannot verify from the listing page.`;
}

function isLocalDev(req: Request): boolean {
  const apiUrl = req.headers.get('Base44-Api-Url') || '';
  if (/localhost|127\.0\.0\.1/i.test(apiUrl)) return true;
  try {
    const host = new URL(req.url).hostname;
    if (host === 'localhost' || host === '127.0.0.1') return true;
  } catch {
    // ignore
  }
  const denoEnv = Deno.env.get('DENO_ENV') || Deno.env.get('BASE44_ENV') || '';
  return denoEnv === 'development' || denoEnv === 'local';
}

/** Demo Import Mockup Zillow listing — keep pin on verified Google/SF address point. */
const DEMO_MOUNT_VERNON_COORDS = { lat: 37.718947, lng: -122.450418 };
const DEMO_MOUNT_VERNON_ADDRESS = '615 Mount Vernon Ave, San Francisco, CA 94112';

function isDemoMountVernonListing(url: string, address?: string | null): boolean {
  if (/615-Mount-Vernon-Ave-San-Francisco-CA-94112/i.test(url) || /15191476_zpid/i.test(url)) {
    return true;
  }
  return /615\s+Mount\s+Vernon/i.test(String(address || ''));
}

function applyDemoMountVernonCoords<T extends { lat?: number | null; lng?: number | null; address?: string | null }>(
  parsed: T,
  url: string,
): T {
  if (!isDemoMountVernonListing(url, parsed.address)) return parsed;
  return {
    ...parsed,
    lat: DEMO_MOUNT_VERNON_COORDS.lat,
    lng: DEMO_MOUNT_VERNON_COORDS.lng,
    address: parsed.address || DEMO_MOUNT_VERNON_ADDRESS,
  };
}

/** Fake but complete listing so guest upload can be exercised without InvokeLLM. */
function buildLocalMockListing(url: string, partial: ParsedListing): Partial<ParsedListing> {
  const isDemo = isDemoMountVernonListing(url, partial.address);
  const address = partial.address || (isDemo ? DEMO_MOUNT_VERNON_ADDRESS : '123 Demo Street, San Francisco, CA 94102');
  const title = partial.title || (isDemo ? '615 Mount Vernon Ave' : 'Local Dev Sample Home');
  return {
    title,
    address,
    description:
      partial.description
      || `[LOCAL DEV MOCK] Parsed from ${url}. Core.InvokeLLM is unavailable locally — `
      + 'these fields are fabricated so you can test Create Workspace without deploying AI.',
    price: partial.price || '$1,250,000',
    beds: partial.beds ?? 3,
    baths: partial.baths ?? 2.5,
    sqft: partial.sqft ?? 1850,
    lat: isDemo ? DEMO_MOUNT_VERNON_COORDS.lat : (partial.lat ?? 37.7749),
    lng: isDemo ? DEMO_MOUNT_VERNON_COORDS.lng : (partial.lng ?? -122.4194),
    days_on_market: partial.days_on_market ?? 12,
    listed_date: partial.listed_date || new Date().toISOString().slice(0, 10),
    property_type: partial.property_type || 'Single Family',
    year_built: partial.year_built ?? 1998,
    hoa_fee: partial.hoa_fee || null,
    realtor_name: partial.realtor_name || 'Alex Agent (Local Mock)',
    realtor_photo_url: partial.realtor_photo_url || null,
    realtor_email: partial.realtor_email || 'alex.agent@example.com',
    realtor_phone: partial.realtor_phone || '(415) 555-0100',
    realtor_license_info: partial.realtor_license_info || 'DRE #01234567 — Local Dev Realty',
    open_house_events: partial.open_house_events?.length
      ? partial.open_house_events
      : [{ date: null, start_time: null, end_time: null, summary: 'Sat 1:00pm-3:00pm' }],
  };
}

function isLocalLlmUnsupportedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /InvokeLLM is not supported in local development/i.test(msg)
    || /not supported in local development/i.test(msg);
}

async function enrichWithLlm(
  // Use service-role integrations so anonymous guest publishers can parse listings.
  integrations: { Core: { InvokeLLM: Function } },
  url: string,
  partial: ParsedListing,
  localDev = false,
): Promise<Partial<ParsedListing>> {
  if (localDev) {
    console.warn('[fetchListingMeta] local dev — returning mock LLM listing enrichment');
    return mapLlmListingResult(buildLocalMockListing(url, partial) as Record<string, unknown>);
  }

  try {
    const result = await integrations.Core.InvokeLLM({
      prompt: buildLlmPrompt(url, partial),
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: LISTING_TEXT_LLM_SCHEMA,
    });

    if (result && typeof result === 'object') {
      return mapLlmListingResult(result as Record<string, unknown>);
    }
  } catch (err) {
    if (isLocalLlmUnsupportedError(err)) {
      console.warn('[fetchListingMeta] InvokeLLM unsupported locally — using mock enrichment');
      return mapLlmListingResult(buildLocalMockListing(url, partial) as Record<string, unknown>);
    }
    console.error('LLM listing enrichment failed:', err);
  }
  return {};
}

async function ensureCoordinates(
  parsed: ParsedListing,
  opts: { preferGeocode?: boolean } = {},
): Promise<ParsedListing> {
  if (!parsed.address) return parsed;
  // Keep existing coordinates unless the caller asks us to re-geocode authoritatively
  // (used after LLM enrichment, which can return imprecise guessed coordinates).
  if (!opts.preferGeocode && parsed.lat != null && parsed.lng != null) return parsed;

  const coords = await geocodeAddress(parsed.address);
  if (coords) {
    return { ...parsed, lat: coords.lat, lng: coords.lng };
  }
  return parsed;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // Guests may create workspaces without login; listing parse is public.
    // LLM / privileged integrations run as service role.
    const integrations = base44.asServiceRole.integrations;
    const localDev = isLocalDev(req);

    const { url } = await req.json();
    if (!url) return Response.json({ error: 'Missing url' }, { status: 400 });

    const urlParsed = parseAddressFromListingUrl(url);
    let parsed = mergeListingData(urlParsed);
    let blocked = false;

    try {
      const html = await fetchHtml(url);
      blocked = isBlockedPage(html);
      if (!blocked) {
        parsed = mergeListingData(urlParsed, parseListingHtml(html));
      }
    } catch {
      blocked = true;
    }

    parsed = await ensureCoordinates(parsed);

    let enriched = false;
    if (blocked || needsFieldEnrichment(parsed) || localDev) {
      const llmData = await enrichWithLlm(integrations, url, parsed, localDev);
      parsed = mergeListingData(parsed, llmData);
      enriched = true;
      // After LLM enrichment, re-geocode the address with Google (authoritative) so the
      // pin aligns with Google Maps — LLM-supplied coordinates are often imprecise.
      parsed = await ensureCoordinates(parsed, { preferGeocode: hasGoogleGeocoder() });
    }

    // Demo Mount Vernon Zillow URL: never let scrape/LLM/geocode move the pin.
    parsed = applyDemoMountVernonCoords(parsed, url);

    // Zillow often blocks HTML (captcha) so cover/images stay empty even after LLM text
    // enrichment. Recover ranked gallery photos — client will rehost into HapSTR storage.
    if (!parsed.cover_image && !(parsed.images || []).length) {
      const og = await fetchRemoteOgImage(url);
      if (og) {
        parsed = mergeListingData(parsed, { cover_image: og, images: [og] });
        console.log('[fetchListingMeta] filled cover from gallery lookup');
      }
    }

    // Never ship third-party listing-agent contact to the client form.
    parsed = {
      ...parsed,
      realtor_name: null,
      realtor_photo_url: null,
      realtor_email: null,
      realtor_phone: null,
      realtor_license_info: null,
    };

    const usable = hasMinimalListingData(parsed);
    const completeText = Boolean(
      parsed.price
      && parsed.beds != null
      && parsed.baths != null
      && parsed.sqft != null
      && parsed.description
      && parsed.lat != null
      && parsed.lng != null,
    );

    return Response.json({
      ...parsed,
      blocked,
      enriched,
      complete_text: completeText,
      partial: usable && !completeText,
      needs_enrichment: !usable,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to parse listing URL' },
      { status: 500 },
    );
  }
});