import { detectTrafficSource } from './trafficSource';

/**
 * Maps a detected traffic channel onto BuyerLead `source` (granular Lead Source
 * enum) and `first_touch_source` / `last_touch_source` (touch-point enums).
 *
 * Used when a buyer arrives via a Hapstr share link — e.g. from a realtor's
 * social media post — so the listing is saved under "Shared by realtor" with
 * the correct social channel stamped for attribution.
 */

const SOURCE_BY_CHANNEL = {
  'Facebook': 'Facebook — Organic Post',
  'Instagram': 'Instagram',
  'Threads': 'Threads',
  'TikTok': 'TikTok',
  'X (Twitter)': 'X (Twitter)',
  'LinkedIn': 'LinkedIn — Organic Post',
  'Reddit': 'Reddit',
  'WhatsApp': 'WhatsApp',
  'Telegram': 'Telegram',
  'LINE': 'LINE',
  'WeChat': 'Other',
  'iMessage': 'iMessage / SMS',
  'Email': 'Email',
  'Google': 'Other',
  'QR Code': 'QR Code',
  'Agent Invitation': 'Agent Invitation',
  'Direct Link': 'Direct Link',
};

const FIRST_TOUCH_BY_CHANNEL = {
  'Facebook': 'Facebook',
  'Instagram': 'Instagram',
  'Threads': 'Threads',
  'TikTok': 'TikTok',
  'X (Twitter)': 'X (Twitter)',
  'LinkedIn': 'LinkedIn',
  'Reddit': 'Reddit',
  'WhatsApp': 'WhatsApp',
  'Telegram': 'Telegram',
  'LINE': 'LINE',
  'WeChat': 'WeChat',
  'iMessage': 'iMessage',
  'Email': 'Email',
  'Google': 'Google',
  'QR Code': 'QR Code',
  'Agent Invitation': 'Agent Invitation',
  'Direct Link': 'Direct Link',
};

/**
 * @param {boolean} isAgentInvite - true when the link carried an invite token.
 */
export function resolveBuyerLeadAttribution(isAgentInvite = false) {
  const traffic = detectTrafficSource();
  const channel = isAgentInvite ? 'Agent Invitation' : traffic.normalizedSource;
  return {
    source: isAgentInvite ? 'Agent Invitation' : (SOURCE_BY_CHANNEL[channel] || 'Other'),
    first_touch_source: isAgentInvite ? 'Agent Invitation' : (FIRST_TOUCH_BY_CHANNEL[channel] || 'Other'),
    last_touch_source: isAgentInvite ? 'Agent Invitation' : (FIRST_TOUCH_BY_CHANNEL[channel] || 'Other'),
    traffic_source: traffic.rawReferrer || traffic.utmSource || channel,
  };
}