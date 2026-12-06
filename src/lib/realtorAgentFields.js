import { cleanListingText } from './listingDetails.js';

/**
 * Values an earlier bug scraped from MLS listing agents and wrote onto User.
 * Also match common normalizations so cleanup is durable.
 */
const SCRAPED_MLS_PHONES = new Set([
  '4152056312',
  '14152056312',
]);

const SCRAPED_MLS_LICENSE_HINTS = [
  /01382609/,
  /dre\s*#?\s*01382609\s*[—–-]?\s*compass/i,
];

const SCRAPED_MLS_PHOTO_HINTS = [
  /cdn-redfin\.com/i,
  /compass\.com\/api\/v3\/user/i,
  /rdcpix\.com/i,
  /agent-photo/i,
  /headshot/i,
];

const CLEANUP_FLAG = 'hapstr-scrub-scraped-mls-agent-v1';

export function normalizePhoneDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

export function isScrapedMlsAgentPhone(value) {
  const digits = normalizePhoneDigits(value);
  if (!digits) return false;
  return SCRAPED_MLS_PHONES.has(digits) || SCRAPED_MLS_PHONES.has(digits.replace(/^1/, ''));
}

export function isScrapedMlsAgentLicense(value) {
  const raw = cleanListingText(value);
  if (!raw) return false;
  return SCRAPED_MLS_LICENSE_HINTS.some((re) => re.test(raw));
}

export function isScrapedMlsAgentPhoto(value) {
  const raw = cleanListingText(value);
  if (!raw) return false;
  return SCRAPED_MLS_PHOTO_HINTS.some((re) => re.test(raw));
}

/**
 * Prefill listing-agent fields from the signed-in realtor's profile ONLY.
 * Scrubs known MLS-agent leftovers that were wrongly saved onto User.
 */
export function agentFieldsFromUser(user) {
  if (!user) {
    return {
      realtor_name: '',
      realtor_email: '',
      realtor_phone: '',
      realtor_license_info: '',
      realtor_photo_url: '',
    };
  }
  const phone = cleanListingText(user.phone || user.phone_number || user.mobile) || '';
  const license = cleanListingText(user.realtor_license_info) || '';
  const photo = cleanListingText(user.avatar_url) || '';
  return {
    realtor_name: cleanListingText(user.full_name || user.name) || '',
    realtor_email: cleanListingText(user.email) || '',
    realtor_phone: isScrapedMlsAgentPhone(phone) ? '' : phone,
    realtor_license_info: isScrapedMlsAgentLicense(license) ? '' : license,
    realtor_photo_url: isScrapedMlsAgentPhoto(photo) ? '' : photo,
  };
}

/** @deprecated Prefer agentFieldsFromUser only — prior listing agent data is MLS noise. */
export function mergeAgentFieldsFromShowcase(base, _showcase) {
  return { ...base };
}

/** Keep existing form values when present; otherwise fill from the user profile only. */
export function mergeAgentFieldsWithProfile(form, user, _showcaseFallback = null) {
  const fromUser = agentFieldsFromUser(user);
  const formPhone = cleanListingText(form?.realtor_phone);
  const formLicense = cleanListingText(form?.realtor_license_info);
  const formPhoto = cleanListingText(form?.realtor_photo_url);
  return {
    realtor_name: cleanListingText(form?.realtor_name) || fromUser.realtor_name,
    realtor_email: cleanListingText(form?.realtor_email) || fromUser.realtor_email,
    realtor_phone: (formPhone && !isScrapedMlsAgentPhone(formPhone) ? formPhone : '') || fromUser.realtor_phone,
    realtor_license_info: (formLicense && !isScrapedMlsAgentLicense(formLicense) ? formLicense : '')
      || fromUser.realtor_license_info,
    realtor_photo_url: (formPhoto && !isScrapedMlsAgentPhoto(formPhoto) ? formPhoto : '')
      || fromUser.realtor_photo_url,
  };
}

/** True when a URL looks like a loadable image (HEAD/GET probe). */
export async function imageUrlLoads(url, { timeoutMs = 5_000 } = {}) {
  const src = cleanListingText(url);
  if (!src || !/^https?:\/\//i.test(src)) return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(src, {
        method: 'GET',
        mode: 'cors',
        signal: controller.signal,
        cache: 'force-cache',
      });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (/^image\//i.test(ct) || !ct) return true;
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // CORS often blocks fetch — fall through to Image() probe.
  }
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(false);
      return;
    }
    const img = new Image();
    const done = (ok) => {
      img.onload = null;
      img.onerror = null;
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      done(true);
    };
    img.onerror = () => {
      clearTimeout(timer);
      done(false);
    };
    img.referrerPolicy = 'no-referrer';
    img.src = src;
  });
}

/**
 * One-time: clear scraped MLS agent phone/license/photo that an earlier bug
 * wrote onto the signed-in User. Safe to call on every Add-a-home open.
 */
export async function cleanupScrapedMlsAgentProfile(user, { updateMe } = {}) {
  if (!user || typeof updateMe !== 'function') return user;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(CLEANUP_FLAG) === '1') {
      // Still scrub in-memory for this session even after the write succeeded.
      return {
        ...user,
        phone: isScrapedMlsAgentPhone(user.phone) ? '' : user.phone,
        realtor_license_info: isScrapedMlsAgentLicense(user.realtor_license_info)
          ? ''
          : user.realtor_license_info,
        avatar_url: isScrapedMlsAgentPhoto(user.avatar_url) ? '' : user.avatar_url,
      };
    }
  } catch {
    // private mode
  }

  const patch = {};
  if (isScrapedMlsAgentPhone(user.phone)) patch.phone = '';
  if (isScrapedMlsAgentLicense(user.realtor_license_info)) patch.realtor_license_info = '';
  if (isScrapedMlsAgentPhoto(user.avatar_url)) patch.avatar_url = '';
  if (!Object.keys(patch).length) {
    try {
      localStorage.setItem(CLEANUP_FLAG, '1');
    } catch { /* ignore */ }
    return user;
  }
  try {
    await updateMe(patch);
    try {
      localStorage.setItem(CLEANUP_FLAG, '1');
    } catch { /* ignore */ }
    return { ...user, ...patch };
  } catch (err) {
    console.warn('[realtor] scrub scraped MLS agent profile failed', err);
    return {
      ...user,
      phone: patch.phone !== undefined ? '' : user.phone,
      realtor_license_info: patch.realtor_license_info !== undefined ? '' : user.realtor_license_info,
      avatar_url: patch.avatar_url !== undefined ? '' : user.avatar_url,
    };
  }
}

/**
 * Persist phone / license / HapSTR-hosted avatar onto the User profile.
 * Never writes scraped MLS agent values onto the User.
 */
export async function persistRealtorAgentProfile(user, fields, { updateMe } = {}) {
  if (!user || typeof updateMe !== 'function') return;
  const patch = {};
  const phone = cleanListingText(fields?.realtor_phone);
  const license = cleanListingText(fields?.realtor_license_info);
  const photo = cleanListingText(fields?.realtor_photo_url);
  if (
    phone
    && !isScrapedMlsAgentPhone(phone)
    && !cleanListingText(user.phone)
  ) {
    patch.phone = phone;
  }
  if (
    license
    && !isScrapedMlsAgentLicense(license)
    && !cleanListingText(user.realtor_license_info)
  ) {
    patch.realtor_license_info = license;
  }
  if (
    photo
    && /base44\.(app|com)/i.test(photo)
    && !isScrapedMlsAgentPhoto(photo)
    && !cleanListingText(user.avatar_url)
  ) {
    patch.avatar_url = photo;
  }
  if (!Object.keys(patch).length) return;
  try {
    await updateMe(patch);
  } catch (err) {
    console.warn('[realtor] persist agent profile failed', err);
  }
}
