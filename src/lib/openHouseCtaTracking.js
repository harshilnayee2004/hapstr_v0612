import { recordInteraction } from '@/lib/trafficTracking';
import { track } from '@/lib/analytics';

/** Demo open house the buyer-landing primary CTAs link to (guest preview allowed). */
export const DEMO_OPEN_HOUSE_TOKEN = '1cb0d072c4bb45fb';
export const DEMO_OPEN_HOUSE_PATH = `/open-house/${DEMO_OPEN_HOUSE_TOKEN}?guest=1`;

/** True when this open-house token is the landing-page sample (guest tour allowed). */
export function isDemoOpenHouseToken(token) {
  return String(token || '').trim() === DEMO_OPEN_HOUSE_TOKEN;
}

/**
 * Dedicated click event for buyer-landing Open House CTAs.
 * Lands in SiteTrafficEvent as interaction `open_house_cta_click`
 * (source encoded in the label for admin traffic queries) and in
 * PostHog/Amplitude as `open_house_cta_click` / `landing_primary_cta_click`.
 *
 * @param {'hero' | 'nav' | 'trust' | string} source
 */
export function trackOpenHouseCtaClick(source = 'unknown') {
  const src = String(source || 'unknown');
  recordInteraction(`open_house_cta_click:${src}`, {
    path: typeof window !== 'undefined' ? window.location.pathname : '/buyer-open-house',
  });
  if (src === 'hero' || src === 'nav' || src === 'trust') {
    recordInteraction(`landing_primary_cta_click:${src}`, {
      path: typeof window !== 'undefined' ? window.location.pathname : '/buyer-open-house',
    });
  }
  track('open_house_cta_click', { source: src, href: DEMO_OPEN_HOUSE_PATH });
  track('landing_primary_cta_click', { source: src, href: DEMO_OPEN_HOUSE_PATH });
}
