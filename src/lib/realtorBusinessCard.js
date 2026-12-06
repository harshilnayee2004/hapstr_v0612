const DEMO_BUSINESS_CARD_KEY = 'hapstr-realtor-business-card-v1';

export function getDemoBusinessCardUrl() {
  try {
    return localStorage.getItem(DEMO_BUSINESS_CARD_KEY) || null;
  } catch {
    return null;
  }
}

export function setDemoBusinessCardUrl(url) {
  try {
    if (url) localStorage.setItem(DEMO_BUSINESS_CARD_KEY, url);
    else localStorage.removeItem(DEMO_BUSINESS_CARD_KEY);
  } catch {
    // quota / private mode
  }
}

export function resolveShowcaseBusinessCard(showcase, user) {
  return showcase?.business_card_url || user?.business_card_url || null;
}
