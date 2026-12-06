/**
 * Detects the buyer's traffic source from referrer, UTM params, and URL query params.
 * Returns a structured object with raw referrer, normalized source, and UTM data.
 */
export function detectTrafficSource() {
  const params = new URLSearchParams(window.location.search);
  const ref = document.referrer || '';

  // URL-level overrides (highest priority)
  const utmSource = params.get('utm_source');
  const utmMedium = params.get('utm_medium');
  const utmCampaign = params.get('utm_campaign');
  const sourceParam = params.get('source');
  const sharedBy = params.get('sharedBy') || null;

  // Normalize source from referrer
  let normalizedSource = 'Other';
  if (utmSource) {
    normalizedSource = normalizeSourceLabel(utmSource);
  } else if (sourceParam) {
    normalizedSource = normalizeSourceLabel(sourceParam);
  } else if (ref) {
    normalizedSource = normalizeFromReferrer(ref);
  } else if (sharedBy) {
    normalizedSource = 'Direct Link';
  } else {
    normalizedSource = 'Direct Link';
  }

  // Detect device type
  const ua = navigator.userAgent;
  let deviceType = 'Desktop';
  if (/tablet|ipad|playbook|silk/i.test(ua)) deviceType = 'Tablet';
  else if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) deviceType = 'Mobile';

  // Detect browser
  let browserType = 'Unknown';
  if (ua.includes('Chrome') && !ua.includes('Edg')) browserType = 'Chrome';
  else if (ua.includes('Safari') && !ua.includes('Chrome')) browserType = 'Safari';
  else if (ua.includes('Firefox')) browserType = 'Firefox';
  else if (ua.includes('Edg')) browserType = 'Edge';
  else if (ua.includes('OPR') || ua.includes('Opera')) browserType = 'Opera';

  return {
    normalizedSource,
    rawReferrer: ref,
    utmSource,
    utmMedium,
    utmCampaign,
    sharedBy,
    deviceType,
    browserType,
  };
}

function normalizeFromReferrer(ref) {
  if (ref.includes('facebook') || ref.includes('fb.com')) return 'Facebook';
  if (ref.includes('instagram')) return 'Instagram';
  if (ref.includes('threads')) return 'Threads';
  if (ref.includes('tiktok')) return 'TikTok';
  if (ref.includes('twitter') || ref.includes('x.com')) return 'X (Twitter)';
  if (ref.includes('linkedin')) return 'LinkedIn';
  if (ref.includes('reddit')) return 'Reddit';
  if (ref.includes('youtube')) return 'Other';
  if (ref.includes('whatsapp')) return 'WhatsApp';
  if (ref.includes('t.me') || ref.includes('telegram')) return 'Telegram';
  if (ref.includes('line.me')) return 'LINE';
  if (ref.includes('mail') || ref.includes('gmail') || ref.includes('outlook') || ref.includes('yahoo')) return 'Email';
  if (ref.includes('google')) return 'Google';
  return 'Direct Link';
}

function normalizeSourceLabel(source) {
  const s = source.toLowerCase();
  if (s.includes('facebook') || s === 'fb') return 'Facebook';
  if (s.includes('instagram') || s === 'ig') return 'Instagram';
  if (s.includes('threads')) return 'Threads';
  if (s.includes('tiktok')) return 'TikTok';
  if (s.includes('twitter') || s === 'x') return 'X (Twitter)';
  if (s.includes('linkedin')) return 'LinkedIn';
  if (s.includes('reddit')) return 'Reddit';
  if (s.includes('whatsapp') || s === 'wa') return 'WhatsApp';
  if (s.includes('telegram') || s === 'tg') return 'Telegram';
  if (s.includes('line')) return 'LINE';
  if (s.includes('wechat')) return 'WeChat';
  if (s.includes('imessage') || s.includes('sms')) return 'iMessage';
  if (s.includes('email') || s.includes('mail')) return 'Email';
  if (s.includes('google')) return 'Google';
  if (s.includes('qr')) return 'QR Code';
  if (s.includes('agent') || s.includes('invitation') || s.includes('invite')) return 'Agent Invitation';
  return 'Direct Link';
}

/**
 * Build a share/campaign URL with UTM tags so first-touch is not "Direct Link".
 * Examples:
 *   buildTaggedUrl('/', { source: 'investor_deck', medium: 'pdf', campaign: 'gtm_sep' })
 *   buildTaggedUrl('/buyer-open-house', { source: 'linkedin', medium: 'social' })
 *   buildTaggedUrl('/open-house/TOKEN', { source: 'qr', medium: 'offline', campaign: 'oh_flyer' })
 */
export function buildTaggedUrl(path, { source, medium, campaign, content } = {}) {
  const base =
    typeof window !== 'undefined' && !/^https?:/i.test(path)
      ? `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`
      : path;
  const url = new URL(base, typeof window !== 'undefined' ? window.location.origin : 'https://hapstr.xyz');
  if (source) url.searchParams.set('utm_source', source);
  if (medium) url.searchParams.set('utm_medium', medium);
  if (campaign) url.searchParams.set('utm_campaign', campaign);
  if (content) url.searchParams.set('utm_content', content);
  return url.pathname + url.search + url.hash;
}

/** Suggested presets for GTM / investor / QR shares. */
export const CAMPAIGN_LINK_PRESETS = [
  { label: 'Investor deck', source: 'investor_deck', medium: 'pdf', campaign: 'fundraising' },
  { label: 'LinkedIn post', source: 'linkedin', medium: 'social', campaign: 'organic' },
  { label: 'Email blast', source: 'email', medium: 'email', campaign: 'newsletter' },
  { label: 'Open house QR', source: 'qr', medium: 'offline', campaign: 'open_house' },
];
