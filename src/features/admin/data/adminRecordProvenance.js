// Only explicit test markers and known built-in fixtures are excluded.
// An ordinary saved account/listing is not proof of a verified real-world identity.
export const MOCK_LISTING_URL_PATTERN = '15191476_zpid|615-(?:Mount|Mt)-Vernon|123-Main-St-San-Francisco-CA-94102/12345678_zpid';
const fixtureUrl = new RegExp(MOCK_LISTING_URL_PATTERN, 'i');
const testEmails = new Set(['test@user.com', 'test@gmail.com', 'testerctest161@gmail.com']);

export function isMockAdminRecord(row = {}) {
  if (row.is_sample === true || row.isSample === true || row.is_demo === true || row.is_test === true) return true;
  if (/^(demo|mock|sample)-/i.test(String(row.id || ''))) return true;
  const emails = [row.email, row.realtor_email, row.author_email, row.invitee_email, row.inviter_email, row.buyer_email, row.sender_email];
  if (emails.some((value) => {
    const email = String(value || '').trim().toLowerCase();
    return testEmails.has(email) || /@(?:example\.(?:com|org|net)|test\.com)$/.test(email);
  })) return true;
  const names = [row.name, row.full_name, row.lead_name, row.visitor_name, row.realtor_name];
  if (names.some((name) => /^(test|ctest tester|alex agent)$/i.test(String(name || '').trim()))) return true;
  if ([row.url, row.normalized_url, row.mls_link].some((url) => fixtureUrl.test(String(url || '')))) return true;
  return /123 Demo Street|Sample listing details|Sample Realty/i.test([row.address, row.title, row.description, row.realtor_license_info].filter(Boolean).join(' '));
}