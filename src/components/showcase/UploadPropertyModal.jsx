import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, Upload, Loader2, CheckCircle2, AlertTriangle, ExternalLink, History } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';
import ListingUploadMap, {
  useListingUploadMapControls,
  isPreviewableModelType } from
'./ListingUploadMap';
import { ROOM_OPTIONS } from './PhotoGalleryEditor';
import ListingSetupProgress from '@/components/showcase/ListingSetupProgress';
import ListingSetupDocuments from '@/components/showcase/ListingSetupDocuments';
import ListingSetupLink from '@/components/showcase/ListingSetupLink';
import ListingSetupPropertyFields from '@/components/showcase/ListingSetupPropertyFields';
import ListingSetupField from '@/components/showcase/ListingSetupField';
import { ShareShowcasePanel } from './ShareModal';
import { cardStepBlocked, describeCardUploadError } from '@/lib/cardUpload';
import { clearDraft, draftStorageKey, loadDraft, saveDraft } from '@/lib/addHomeDraft';
import { listingChecklist } from '@/lib/listingFormHints';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/use-toast';
import { resolveListedDate } from '@/lib/listingMarket';
import { geocodeAddress } from '@/lib/addressSearch';
import { parseAddressFromListingUrl, titleFromAddress } from '@/lib/listingUrlParser';
import { recordListingUrl } from '@/lib/listingHistory';
import {
  estimateMonthlyPayment,
  formatMonthlyPayment,
} from '@/lib/listingDetails';
import { displayablePhotoUrl, fetchListingGalleryImages } from '@/lib/propertyPhotos';
import { rankListingPhotoUrls, isStockPlaceholderUrl } from '@/lib/listingPhotoScore';
import {
  agentFieldsFromUser,
  cleanupScrapedMlsAgentProfile,
  imageUrlLoads,
  mergeAgentFieldsWithProfile,
  persistRealtorAgentProfile,
} from '@/lib/realtorAgentFields';
import { isBase44HostedUrl, pickHostedCover, rehostListingPhotosDetailed } from '@/lib/rehostListingPhotosClient';
import {
  formHasTypedDetails,
  buildDefaultMockListingMeta,
  DEMO_MOCKUP_LISTING_URL,
  DEMO_MOCKUP_COORDS,
  isDemoMockupListingUrl,
  applyDemoMockupPinCoords,
} from '@/lib/listingMockMeta';
import { buyerViewPath } from '@/lib/buyerViewNavigation';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useAuth } from '@/lib/AuthContext';
import {
  ensureGuestClaim,
  getGuestClaimId } from
'@/lib/guestClaim';
import {
  addDemoShowcase,
  updateDemoShowcase,
  DEMO_SHOWCASES_QUERY_KEY,
  getDemoShowcases } from
'@/lib/demoShowcaseOverrides';
import {
  markRealtorLiveListingPublished,
  hasPublishedLiveListing } from
'@/lib/realtorPortalData';
import {
  uploadModelFileToHost,
  resolvePersistedModelUrl,
  isTemporaryModelUrl } from
'@/lib/modelStorage';

function resolvePortalTarget(target) {
  if (!target) return null;
  if (typeof target === 'object' && 'current' in target) return target.current;
  return target;
}

/** Accept pasted links that omit the protocol (zillow.com/... → https://...). */
function normalizeListingUrlInput(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}([/:?].*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function looksLikeHttpListingUrl(raw) {
  return /^https?:\/\/.+/i.test(String(raw || '').trim());
}
import { getDemoBusinessCardUrl, setDemoBusinessCardUrl } from '@/lib/realtorBusinessCard';
import { DEMO_SAMPLE_BUSINESS_CARD_URL, DEMO_SAMPLE_FLYER_URLS } from '@/lib/demoMockupMedia';
import {
  realtorProfileIncomplete,
  wasProfileOnboardingDismissed,
  requestProfileOnboarding } from
'@/lib/realtorProfile';
import { unzip } from 'fflate';

// Validates a URL is a real, direct image link — guards against LLMs returning the
// literal string "null"/"undefined" or non-image links instead of omitting the field.
function isValidImageUrl(u) {
  if (typeof u !== 'string' || !/^https?:\/\//i.test(u)) return false;
  if (isStockPlaceholderUrl(u)) return false;
  const path = u.split('?')[0];
  // Gallery allowlist only — never accept -h_ headshots just because they are .jpg on zillowstatic.
  return rankListingPhotoUrls([u]).length > 0;
}

function isBlockedText(value) {
  if (!value) return false;
  const lower = String(value).toLowerCase();
  return [
  'px-captcha',
  'access to this page has been denied',
  'request blocked',
  'your request could not be processed'].
  some((m) => lower.includes(m));
}

function hasUsableListingMeta(meta) {
  const address = meta?.address?.trim();
  const title = meta?.title?.trim();
  if (!address && !title) return false;

  return Boolean(
    address ||
    meta.price ||
    meta.beds != null ||
    meta.baths != null ||
    meta.sqft != null ||
    meta.description && meta.description.length > 20 && !isBlockedText(meta.description) ||
    (meta.images || []).length > 0 ||
    title && title.length > 5 && !isBlockedText(title)
  );
}

function applyUrlFallback(meta, url) {
  const fallback = parseAddressFromListingUrl(url);
  const next = { ...(meta || {}) };
  if (!next.address && fallback.address) next.address = fallback.address;
  if (!next.zpid && fallback.zpid) next.zpid = fallback.zpid;
  if (!next.title && next.address) next.title = titleFromAddress(next.address);
  return next;
}

function needsClientEnrichment(meta) {
  const missingCover = !meta?.cover_image && !(meta?.images || []).length;
  return Boolean(meta?.partial) ||
  !meta?.price ||
  meta?.beds == null ||
  meta?.baths == null ||
  meta?.sqft == null ||
  !meta?.description ||
  meta?.lat == null ||
  meta?.lng == null ||
  missingCover;
}

/** Showcase string fields reject null — use '' when optional/empty. Never persist literal "null". */
function optionalString(value) {
  if (value == null) return '';
  const s = String(value).trim();
  if (!s || /^null$/i.test(s) || /^undefined$/i.test(s)) return '';
  return s;
}

/** Form / LLM text: blank instead of the word "null". */
function cleanFormText(value) {
  return optionalString(value);
}

/** Email fields use format:email — omit empty/invalid instead of sending ''. */
function optionalEmail(value) {
  const s = optionalString(value);
  if (!s) return undefined;
  // Loose check; invalid scraped emails should not block publish.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return undefined;
  return s;
}

function mergeListingMeta(base, extra = {}) {
  const merged = { ...base };
  if (extra.title && !isBlockedText(extra.title)) merged.title = extra.title;
  if (extra.address) merged.address = extra.address;
  if (extra.description && !isBlockedText(extra.description)) merged.description = extra.description;
  if (extra.price) merged.price = extra.price;
  if (extra.beds != null) merged.beds = extra.beds;
  if (extra.baths != null) merged.baths = extra.baths;
  if (extra.sqft != null) merged.sqft = extra.sqft;
  if (extra.lat != null) merged.lat = extra.lat;
  if (extra.lng != null) merged.lng = extra.lng;
  if (extra.days_on_market != null) merged.days_on_market = extra.days_on_market;
  if (extra.listed_date) merged.listed_date = extra.listed_date;
  if (extra.property_type) merged.property_type = extra.property_type;
  if (extra.year_built != null) merged.year_built = extra.year_built;
  if (extra.hoa_fee != null && extra.hoa_fee !== '') merged.hoa_fee = String(extra.hoa_fee);
  if (isValidImageUrl(extra.cover_photo_url)) merged.cover_image = extra.cover_photo_url;
  if (isValidImageUrl(extra.cover_image)) merged.cover_image = extra.cover_image;
  if (Array.isArray(extra.photos) && extra.photos.length) {
    const llmImages = extra.photos
      .map((p) => (typeof p === 'string' ? p : p?.url))
      .filter(isValidImageUrl);
    merged.images = [...new Set([...(merged.images || []), ...llmImages])];
  }
  if (Array.isArray(extra.images) && extra.images.length) {
    const llmImages = extra.images.filter(isValidImageUrl);
    merged.images = [...new Set([...(merged.images || []), ...llmImages])];
  }
  if (merged.cover_image && !(merged.images || []).includes(merged.cover_image)) {
    merged.images = [merged.cover_image, ...(merged.images || [])];
  }
  // Never import third-party listing-agent name/phone/email/photo from MLS scrape.
  merged.partial = !(
  merged.price &&
  merged.beds != null &&
  merged.baths != null &&
  merged.sqft != null &&
  merged.description &&
  merged.lat != null &&
  merged.lng != null);

  return merged;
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
  }
};

async function enrichListingWithLlm(url, partialMeta) {
  const site = url.includes('zillow.com') ? 'Zillow' :
  url.includes('realtor.com') ? 'Realtor.com' :
  url.includes('redfin.com') ? 'Redfin' :
  'this listing site';

  try {
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `Extract ALL property listing details from this ${site} URL using web search:
${url}

${partialMeta.address ? `Known address: ${partialMeta.address}` : ''}
${partialMeta.zpid ? `Zillow zpid: ${partialMeta.zpid}` : ''}

Return title, full address, full description (verbatim), asking price, beds, baths, sqft, lat, lng, days on market, listed date, property type, year built, and monthly HOA fee.

Also return PROPERTY PHOTOS for the listing thumbnail (NOT the listing agent headshot):
- cover_photo_url: direct HTTPS URL of the primary/hero listing photo (photos.zillowstatic.com / rdcpix.com / cdn-redfin.com).
- photos: up to 12 objects { url } from the listing gallery, hero/exterior first.

Do NOT return listing-agent name/phone/email/license/photo — the signed-in realtor supplies their own card.
Use null for any field not shown.`,
      add_context_from_internet: true,
      model: 'gemini_3_flash',
      response_json_schema: LISTING_TEXT_LLM_SCHEMA
    });
    if (result && typeof result === 'object') return result;
  } catch (err) {
    console.error('Client LLM listing enrichment failed:', err);
  }
  return {};
}

function isHostedUrl(url) {
  return isBase44HostedUrl(url);
}

function genToken() {
  return Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 6);
}

/** Last-resort map pin when geocode fails (never prefer this over a real address). */
const DEFAULT_MAP_COORDS = { lat: 37.772652, lng: -122.41952 }; // San Francisco

function parseCoordPair(lat, lng) {
  const la = typeof lat === 'number' ? lat : parseFloat(lat);
  const ln = typeof lng === 'number' ? lng : parseFloat(lng);
  if (Number.isFinite(la) && Number.isFinite(ln)) return { lat: la, lng: ln };
  return null;
}

function isDefaultSanFranciscoPin(coords) {
  if (!coords) return false;
  return (
    Math.abs(coords.lat - DEFAULT_MAP_COORDS.lat) < 0.02 &&
    Math.abs(coords.lng - DEFAULT_MAP_COORDS.lng) < 0.02
  );
}

function coordsOrSanFrancisco(lat, lng) {
  return parseCoordPair(lat, lng) || { ...DEFAULT_MAP_COORDS };
}

async function extractZip(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const data = new Uint8Array(e.target.result);
      unzip(data, (err, files) => {
        if (err) return reject(err);
        resolve(files);
      });
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

// Build blob URLs from extracted zip files so Three.js can load them with relative texture paths
function buildZipBlobUrls(files) {
  const blobMap = {};
  for (const [name, data] of Object.entries(files)) {
    // Skip directories
    if (data.length === 0 && name.endsWith('/')) continue;
    const ext = name.split('.').pop().toLowerCase();
    const mimeMap = {
      glb: 'model/gltf-binary', gltf: 'model/gltf+json',
      obj: 'text/plain', mtl: 'text/plain', fbx: 'application/octet-stream',
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
      webp: 'image/webp', bmp: 'image/bmp', tga: 'image/x-tga'
    };
    const mime = mimeMap[ext] || 'application/octet-stream';
    const blob = new Blob([data], { type: mime });
    const baseName = name.split('/').pop(); // use just filename as key
    blobMap[baseName] = URL.createObjectURL(blob);
    blobMap[name] = blobMap[baseName]; // also store full path
  }
  return blobMap;
}

function findModelFile(files) {
  const modelExts = ['glb', 'gltf', 'obj', 'fbx', 'spz'];
  for (const ext of modelExts) {
    const found = Object.keys(files).find((n) => n.toLowerCase().endsWith(`.${ext}`) && !n.startsWith('__MACOSX'));
    if (found) return { name: found, ext };
  }
  return null;
}

export default function UploadPropertyModal({
  onClose,
  showcase,
  onFirstListingPublished,
  initialListingUrl,
  initialPhase = 'details',
  /** 'overlay' = fullscreen split (Listings). 'embedded' = portal into host page slots (landing). */
  spatialMode = 'overlay',
  leftPortalTarget = null,
  mapPortalTarget = null,
  onPhaseChange = null
}) {
  const isEdit = !!showcase;
  const embedded = spatialMode === 'embedded';
  const { isDemo } = useWorkspaceMode();
  const user = useCurrentUser();
  const { isAuthenticated, refreshGuestClaim } = useAuth();
  const isGuestPublisher = !isDemo && !isAuthenticated;
  const qc = useQueryClient();
  // Autosaved draft (new listings only, this browser only; see lib/addHomeDraft).
  const draftKey = draftStorageKey(user?.id);
  const initialDraftRef = useRef(undefined);
  if (initialDraftRef.current === undefined) {
    initialDraftRef.current = !showcase && initialPhase !== 'spatial' ? loadDraft(draftKey) : null;
  }
  const [draftRestored, setDraftRestored] = useState(() => Boolean(initialDraftRef.current));
  const [form, setForm] = useState(() => {
    const profile = agentFieldsFromUser(user);
    const draftFields = initialDraftRef.current?.fields || {};
    // Edit: keep this listing's own agent card. New listing: signed-in User only (never MLS / prior listing).
    const fromListing = showcase?.id ? {
      realtor_name: cleanFormText(showcase?.realtor_name),
      realtor_photo_url: cleanFormText(showcase?.realtor_photo_url),
      realtor_email: cleanFormText(showcase?.realtor_email),
      realtor_phone: cleanFormText(showcase?.realtor_phone),
      realtor_license_info: cleanFormText(showcase?.realtor_license_info),
    } : {
      realtor_name: '',
      realtor_photo_url: '',
      realtor_email: '',
      realtor_phone: '',
      realtor_license_info: '',
    };
    const base = {
      title: cleanFormText(showcase?.title),
      address: cleanFormText(showcase?.address),
      city: cleanFormText(showcase?.city),
      state: cleanFormText(showcase?.state),
      zip: cleanFormText(showcase?.zip),
      description: cleanFormText(showcase?.description),
      price: cleanFormText(showcase?.price),
      beds: showcase?.beds != null && String(showcase.beds) !== 'null' ? String(showcase.beds) : '',
      baths: showcase?.baths != null && String(showcase.baths) !== 'null' ? String(showcase.baths) : '',
      sqft: showcase?.sqft != null && String(showcase.sqft) !== 'null' ? String(showcase.sqft) : '',
      lat: showcase?.lat != null && String(showcase.lat) !== 'null' ? String(showcase.lat) : '',
      lng: showcase?.lng != null && String(showcase.lng) !== 'null' ? String(showcase.lng) : '',
      property_type: cleanFormText(showcase?.property_type),
      year_built: showcase?.year_built != null && String(showcase.year_built) !== 'null' ? String(showcase.year_built) : '',
      hoa_fee: cleanFormText(showcase?.hoa_fee),
      estimated_monthly_payment: cleanFormText(showcase?.estimated_monthly_payment),
      realtor_name: fromListing.realtor_name || profile.realtor_name,
      realtor_photo_url: fromListing.realtor_photo_url || profile.realtor_photo_url,
      realtor_email: fromListing.realtor_email || profile.realtor_email,
      realtor_phone: fromListing.realtor_phone || profile.realtor_phone,
      realtor_license_info: fromListing.realtor_license_info || profile.realtor_license_info,
    };
    // A saved draft only fills fields that are still empty.
    for (const [k, v] of Object.entries(draftFields)) if (!base[k]) base[k] = v;
    return base;
  });
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [thumbnailPreview, setThumbnailPreview] = useState(
    () => displayablePhotoUrl(showcase?.thumbnail_url || showcase?.cover_image_url) || showcase?.thumbnail_url || null,
  );

  // When auth hydrates: scrub scraped MLS leftovers off User, then prefill from live profile only.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const scrubbed = await cleanupScrapedMlsAgentProfile(user, {
        updateMe: (patch) => base44.auth.updateMe(patch),
      });
      if (cancelled) return;
      const profile = agentFieldsFromUser(scrubbed);
      let photo = profile.realtor_photo_url;
      if (photo) {
        const ok = await imageUrlLoads(photo);
        if (!ok) photo = '';
      }
      if (cancelled) return;
      setForm((f) => ({
        ...f,
        ...mergeAgentFieldsWithProfile(f, {
          ...scrubbed,
          avatar_url: photo || '',
          phone: profile.realtor_phone,
          realtor_license_info: profile.realtor_license_info,
        }),
      }));
    })();
    return () => { cancelled = true; };
  }, [user?.id, user?.email, user?.full_name, user?.phone, user?.realtor_license_info, user?.avatar_url]);

  const [businessCardFile, setBusinessCardFile] = useState(null);
  const [businessCardPreview, setBusinessCardPreview] = useState(showcase?.business_card_url || null);
  const [flyers, setFlyers] = useState(
    Array.isArray(showcase?.flyers) ? showcase.flyers.map((url) => ({ id: genToken(), file: null, preview: url, url })) : []
  );
  const [parsingUpload, setParsingUpload] = useState(false);

  const AGENT_CARD_SCHEMA = {
    type: 'object',
    properties: {
      realtor_name: { type: 'string' },
      realtor_phone: { type: 'string' },
      realtor_email: { type: 'string' },
      realtor_license_info: { type: 'string' }
    }
  };

  const FLYER_SCHEMA = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      address: { type: 'string' },
      price: { type: 'string' },
      beds: { type: 'number' },
      baths: { type: 'number' },
      sqft: { type: 'number' },
      description: { type: 'string' },
      property_type: { type: 'string' },
      year_built: { type: 'number' },
      realtor_name: { type: 'string' },
      realtor_phone: { type: 'string' },
      realtor_email: { type: 'string' },
      realtor_license_info: { type: 'string' }
    }
  };

  // Step 1 card state: idle | uploading | ready | read_failed | upload_failed (see lib/cardUpload).
  const [cardState, setCardState] = useState('idle');
  const [cardError, setCardError] = useState('');
  /** URL of the card file once it has been uploaded, so publish never uploads it twice. */
  const uploadedCardRef = useRef({ file: null, url: null });

  const parseBusinessCard = async (file) => {
    if (!file) return;
    setParsingUpload(true);
    setCardState('uploading');
    setCardError('');
    uploadedCardRef.current = { file: null, url: null };
    let file_url;
    try {
      ({ file_url } = await base44.integrations.Core.UploadFile({ file }));
      if (!file_url) throw new Error('Upload returned no file URL');
      uploadedCardRef.current = { file, url: file_url };
    } catch (err) {
      console.error('Business card upload failed:', err);
      setCardState('upload_failed');
      setCardError(describeCardUploadError(err));
      setParsingUpload(false);
      return;
    }
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Extract the listing agent's contact details from this business card image. Return realtor_name, realtor_phone, realtor_email, and realtor_license_info (license # / brokerage). Use null for any field not visible.`,
        file_urls: [file_url],
        response_json_schema: AGENT_CARD_SCHEMA
      });
      if (result && typeof result === 'object') {
        setForm((f) => ({
          ...f,
          realtor_name: cleanFormText(result.realtor_name) || f.realtor_name,
          realtor_phone: cleanFormText(result.realtor_phone) || f.realtor_phone,
          realtor_email: cleanFormText(result.realtor_email) || f.realtor_email,
          realtor_license_info: cleanFormText(result.realtor_license_info) || f.realtor_license_info
        }));
        toast({ title: 'Business card parsed', description: 'Listing agent info filled in below.' });
      }
      setCardState('ready');
    } catch (err) {
      // The card itself is saved; only reading its text failed, so the realtor can carry on by hand.
      console.error('Business card parse failed:', err);
      setCardState('read_failed');
      toast({ title: 'Could not parse business card', description: 'Enter agent details manually below.', variant: 'destructive' });
    } finally {
      setParsingUpload(false);
    }
  };

  const retryBusinessCard = () => {
    if (businessCardFile) parseBusinessCard(businessCardFile);
  };

  const removeBusinessCard = () => {
    setBusinessCardFile(null);
    setBusinessCardPreview(null);
    setCardState('idle');
    setCardError('');
    uploadedCardRef.current = { file: null, url: null };
  };

  const parseFlyer = async (file) => {
    if (!file) return null;
    setParsingUpload(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Extract all property listing details from this real estate flyer image. Return title, address, price (as a string), beds, baths, sqft, description, property_type, year_built, and the listing agent's realtor_name, realtor_phone, realtor_email, realtor_license_info. Use null for any field not visible.`,
        file_urls: [file_url],
        response_json_schema: FLYER_SCHEMA
      });
      if (result && typeof result === 'object') {
        setForm((f) => ({
          ...f,
          title: cleanFormText(result.title) || f.title,
          address: cleanFormText(result.address) || f.address,
          price: cleanFormText(result.price) || f.price,
          beds: result.beds != null ? String(result.beds) : f.beds,
          baths: result.baths != null ? String(result.baths) : f.baths,
          sqft: result.sqft != null ? String(result.sqft) : f.sqft,
          description: cleanFormText(result.description) || f.description,
          property_type: cleanFormText(result.property_type) || f.property_type,
          year_built: result.year_built != null ? String(result.year_built) : f.year_built,
          realtor_name: cleanFormText(result.realtor_name) || f.realtor_name,
          realtor_phone: cleanFormText(result.realtor_phone) || f.realtor_phone,
          realtor_email: cleanFormText(result.realtor_email) || f.realtor_email,
          realtor_license_info: cleanFormText(result.realtor_license_info) || f.realtor_license_info
        }));
        toast({ title: 'Flyer parsed', description: 'Property details filled in below.' });
      }
      return file_url;
    } catch (err) {
      console.error('Flyer parse failed:', err);
      toast({ title: 'Could not parse flyer', description: 'Enter details manually below.', variant: 'destructive' });
      return null;
    } finally {
      setParsingUpload(false);
    }
  };
  const [modelFile, setModelFile] = useState(null);
  const [zipModelEntry, setZipModelEntry] = useState(null); // { name, ext, blobUrl }
  const [zipProcessing, setZipProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [phase, setPhase] = useState(initialPhase === 'spatial' ? 'spatial' : 'details');
  const [detailsStep, setDetailsStep] = useState(1);
  const [setupError, setSetupError] = useState('');
  const [publishedListing, setPublishedListing] = useState(/** @type {null | { id?: string, title?: string, address?: string, price?: string, share_token?: string, realtor_share_count?: number, created_by_id?: string | null }} */null);
  const [listingUrl, setListingUrl] = useState(showcase?.mls_link || initialListingUrl || initialDraftRef.current?.listingUrl || '');
  const [listingMeta, setListingMeta] = useState({
    mls_link: showcase?.mls_link || '',
    listed_date: showcase?.listed_date || null
  });
  const [parsing, setParsing] = useState(false);
  const [parsePhase, setParsePhase] = useState('');
  const [parsed, setParsed] = useState(false);
  const [parsedPhotos, setParsedPhotos] = useState([]);
  const [photoImportNotice, setPhotoImportNotice] = useState(null);
  const [coverPhotoError, setCoverPhotoError] = useState(false);
  const [spatialPosition, setSpatialPosition] = useState(() => ({
    lat: showcase?.lat != null ? Number(showcase.lat) : NaN,
    lng: showcase?.lng != null ? Number(showcase.lng) : NaN,
    rotation: showcase?.rotation || 0,
    elevationOffset: showcase?.elevation_offset || 0,
    scale: showcase?.scale || 1
  }));
  const [initialSpatialPosition, setInitialSpatialPosition] = useState(null);
  const [activeTool, setActiveTool] = useState(null);
  const [tileOpacity, setTileOpacity] = useState(1);
  const [moveStep, setMoveStep] = useState(1);
  // ids of gallery photos that were already saved (loaded on edit) — used to detect removals on save
  const originalPhotoIds = useRef([]);
  /** After Parse succeeds, advance to spatial once form state has flushed. */
  const advanceAfterParseRef = useRef(null);
  const modelFileInputRef = useRef(null);
  /** Force a re-render once embedded portal hosts mount after spatial phase starts. */
  const [portalHostEpoch, setPortalHostEpoch] = useState(0);

  // Prefill only when editing a listing that already has a card, or in demo.
  // New live listings start empty so realtors upload a real card (not a stock image).
  useEffect(() => {
    if (showcase?.business_card_url) {
      setBusinessCardPreview(showcase.business_card_url);
      return;
    }
    if (isDemo) {
      const demoCard = getDemoBusinessCardUrl();
      if (demoCard) setBusinessCardPreview(demoCard);
    }
  }, [isDemo, showcase?.business_card_url]);

  // Load previously-saved gallery photos when editing an existing showcase
  useEffect(() => {
    if (!isEdit) return;
    base44.entities.DesignIdea.filter({ showcase_id: showcase.id }).then((ideas) => {
      const loaded = ideas.map((idea) => {
        const inList = ROOM_OPTIONS.includes(idea.room);
        return {
          id: idea.id,
          url: idea.image_url,
          file: null,
          caption: idea.title || '',
          room: inList ? idea.room : 'Other',
          customLabel: inList ? '' : idea.room || '',
          existing: true
        };
      });
      originalPhotoIds.current = loaded.map((p) => p.id);
      setParsedPhotos(loaded);
    });
  }, [isEdit, showcase?.id]);

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  // Auto-parse the listing link when opened with a pre-filled URL (e.g. from Free Start)
  useEffect(() => {
    if (initialListingUrl && !isEdit) {
      parseListingUrl();
    }
  }, []);

  // Embedded spatial UI portals into host slots. Hosts may mount one frame after
  // phase flips to spatial — bump so we don't render into null forever.
  useLayoutEffect(() => {
    if (!embedded || (phase !== 'spatial' && phase !== 'success')) return undefined;
    const leftHost = resolvePortalTarget(leftPortalTarget);
    const mapHost = resolvePortalTarget(mapPortalTarget);
    if (leftHost && mapHost) return undefined;
    const id = requestAnimationFrame(() => setPortalHostEpoch((n) => n + 1));
    return () => cancelAnimationFrame(id);
  }, [embedded, phase, leftPortalTarget, mapPortalTarget, portalHostEpoch]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Draft autosave (new listings, this browser only). Stops once the listing is published.
  useEffect(() => {
    if (isEdit || publishedListing) return undefined;
    const timer = setTimeout(() => saveDraft(draftKey, form, { listingUrl }), 600);
    return () => clearTimeout(timer);
  }, [form, listingUrl, isEdit, publishedListing, draftKey]);

  const discardDraft = () => {
    clearDraft(draftKey);
    setForm((f) => ({
      ...f, title: '', address: '', city: '', state: '', zip: '', description: '', price: '', beds: '', baths: '',
      sqft: '', lat: '', lng: '', property_type: '', year_built: '', hoa_fee: '', estimated_monthly_payment: '',
    }));
    setListingUrl('');
    setDraftRestored(false);
  };

  const handleCoverPhotoError = () => {
    // First failure: try a hotlink-safe proxy. Keep the preview — don't wipe it.
    const current = thumbnailPreview;
    if (current && !/weserv\.nl/i.test(current) && /^https?:\/\//i.test(current)) {
      const proxied = displayablePhotoUrl(current);
      if (proxied && proxied !== current) {
        setCoverPhotoError(false);
        setThumbnailPreview(proxied);
        return;
      }
    }
    // Soft fail: keep the last preview URL for the share panel; show a notice.
    setCoverPhotoError(true);
    setPhotoImportNotice('Cover photo could not load in preview. It may still save after rehost — or upload one manually.');
  };

  const handleThumbnailChange = (file) => {
    if (!file) return;
    setThumbnailFile(file);
    setCoverPhotoError(false);
    setPhotoImportNotice(null);
    setThumbnailPreview(URL.createObjectURL(file));
  };

  const resolveBusinessCardUrl = async () => {
    if (businessCardFile) {
      const cached = uploadedCardRef.current;
      const file_url = cached.file === businessCardFile && cached.url
        ? cached.url
        : (await base44.integrations.Core.UploadFile({ file: businessCardFile })).file_url;
      if (isDemo) {
        setDemoBusinessCardUrl(file_url);
      } else if (isAuthenticated) {
        await base44.auth.updateMe({ business_card_url: file_url });
        toast({
          title: 'Saved to your profile',
          description: 'This business card will be ready for your next listing too.',
        });
      }
      // Guests: attach card URL to this listing only (no profile update).
      return file_url;
    }
    if (businessCardPreview && !businessCardPreview.startsWith('blob:')) {
      return businessCardPreview;
    }
    if (isDemo) {
      return getDemoBusinessCardUrl();
    }
    if (!isAuthenticated) return null;
    const me = await base44.auth.me().catch(() => null);
    return me?.business_card_url || null;
  };

  /**
   * Mockup parse: attach a sample business card and flyer so the realtor can
   * walk through the open-house card/flyer step without their own files. Never
   * overwrites a card or flyer the realtor already added.
   */
  const applyDemoMockupMedia = () => {
    setBusinessCardPreview((prev) => prev || getDemoBusinessCardUrl() || DEMO_SAMPLE_BUSINESS_CARD_URL);
    setFlyers((prev) => prev.length
      ? prev
      : DEMO_SAMPLE_FLYER_URLS.map((url) => ({ id: genToken(), file: null, preview: url, url })));
  };

  const addManualPhotos = (files) => {
    const newPhotos = Array.from(files).map((file) => ({
      id: genToken(),
      url: URL.createObjectURL(file),
      file,
      room: '',
      customLabel: '',
      caption: ''
    }));
    setParsedPhotos((prev) => [...prev, ...newPhotos]);
    setPhotoImportNotice(null);
    // First photo ever added (no cover set yet) automatically becomes the cover photo
    if (!thumbnailPreview && newPhotos.length > 0) {
      setThumbnailFile(newPhotos[0].file);
      setThumbnailPreview(newPhotos[0].url);
      setCoverPhotoError(false);
    }
  };

  const removePhoto = (id) => {
    setParsedPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const updatePhotoRoom = (id, room) => {
    setParsedPhotos((prev) => prev.map((p) => p.id === id ? { ...p, room } : p));
  };

  const updatePhotoCustomLabel = (id, customLabel) => {
    setParsedPhotos((prev) => prev.map((p) => p.id === id ? { ...p, customLabel } : p));
  };

  const setPhotoAsCover = (photo) => {
    setThumbnailFile(photo.file || null);
    setThumbnailPreview(photo.url);
    setCoverPhotoError(false);
  };

  const handleFileChange = async (file) => {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    track('listing_3d_model_attached', { file_type: ext });
    if (ext === 'zip') {
      setZipProcessing(true);
      setZipModelEntry(null);
      setModelFile(null);
      const files = await extractZip(file);
      const blobUrls = buildZipBlobUrls(files);
      const modelEntry = findModelFile(files);
      if (modelEntry) {
        setZipModelEntry({ ...modelEntry, blobUrl: blobUrls[modelEntry.name] || blobUrls[modelEntry.name.split('/').pop()] });
      }
      setZipProcessing(false);
      setModelFile(file); // keep original zip for upload
    } else {
      setModelFile(file);
      setZipModelEntry(null);
    }
    // Fade buildings so the new model is easier to see (don't raise fade if already lower).
    setTileOpacity((prev) => prev > 0.7 ? 0.7 : prev);
    // Default yaw so the model isn't axis-aligned with the street grid.
    setSpatialPosition((prev) => ({ ...prev, rotation: 135 }));
  };

  const parseListingUrl = async () => {
    let url = normalizeListingUrlInput(listingUrl);
    const intentionalEmptyMock = !url;
    // Import Mockup with an empty field uses the demo Zillow listing.
    if (!url) {
      url = DEMO_MOCKUP_LISTING_URL;
    }
    if (url !== listingUrl.trim()) {
      setListingUrl(url);
    }
    const looksLikeListingUrl = looksLikeHttpListingUrl(url);
    const useDemoMockupDirect = intentionalEmptyMock || isDemoMockupListingUrl(url);
    setParsing(true);
    setParsePhase(
      intentionalEmptyMock || (useDemoMockupDirect && !looksLikeListingUrl)
        ? 'Loading demo mockup listing…'
        : looksLikeListingUrl
          ? 'Extracting listing details…'
          : 'Loading mock data since the URL is not valid…'
    );
    setParsed(false);
    setCoverPhotoError(false);
    setPhotoImportNotice(null);

    try {
      const userTypedDetails = formHasTypedDetails(form);
      let meta;
      let usedMockFallback = false;

      // Empty Import Mockup (and known demo Zillow URL) — use verified Mount Vernon
      // pin coords. Skip network/LLM so scrape/enrichment cannot move the pin.
      if (intentionalEmptyMock) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        meta = applyDemoMockupPinCoords(buildDefaultMockListingMeta(url, {}), url);
        meta.enriched = true;
        usedMockFallback = true;
      } else if (!looksLikeListingUrl) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        meta = applyDemoMockupPinCoords(buildDefaultMockListingMeta(url, {}), url);
        meta.enriched = true;
        usedMockFallback = true;
      } else {
        // `_ts` busts any platform response cache keyed on the full invoke body
        // (Zillow URLs were stuck returning pre-photo-pipeline payloads).
        const metaRes = await base44.functions.invoke('fetchListingMeta', { url, _ts: Date.now() });
        meta = applyUrlFallback(metaRes?.data || metaRes || null, url);

        if (!meta || meta.error) {
          if (!userTypedDetails) {
            meta = applyUrlFallback(buildDefaultMockListingMeta(url, meta || {}), url);
            meta.enriched = true;
            usedMockFallback = true;
          } else {
            throw new Error(meta?.error || 'Could not parse listing URL');
          }
        }

        if (meta.needs_enrichment) {
          if (!userTypedDetails) {
            meta = mergeListingMeta(meta, buildDefaultMockListingMeta(url, meta));
            meta.enriched = true;
            meta.needs_enrichment = false;
            usedMockFallback = true;
          } else {
            throw new Error(
              meta.blocked ?
              'This listing site blocked automated access. Try again, or paste a link with the address in the URL, or enter details manually.' :
              'Could not extract property details from this link. Try again or enter details manually.'
            );
          }
        }

        if (needsClientEnrichment(meta) && !meta.enriched) {
          setParsePhase('Looking up property details…');
          const llmResult = await enrichListingWithLlm(url, meta);
          meta = mergeListingMeta(meta, llmResult);
          meta.enriched = true;
        }

        if (!hasUsableListingMeta(meta)) {
          if (!userTypedDetails) {
            meta = applyUrlFallback(buildDefaultMockListingMeta(url, meta || {}), url);
            meta.enriched = true;
            usedMockFallback = true;
          } else {
            throw new Error('Could not extract property details from this link.');
          }
        }

        // Demo Zillow URL: keep listing text from parse, but never trust scraped/LLM pin.
        meta = applyDemoMockupPinCoords(meta, url);
      }

      if (!meta.title && meta.address) {
        meta.title = titleFromAddress(meta.address);
      }

      // Rank gallery/CDN property shots above og:image / agent portraits / stock.
      let scrapedImages = rankListingPhotoUrls([
        ...(isValidImageUrl(meta.cover_image) ? [meta.cover_image] : []),
        ...((meta.images || []).filter((u) => isValidImageUrl(u))),
      ]);

      // Zillow captcha often leaves gallery empty — pull ranked gallery URLs (Jina).
      if (scrapedImages.length === 0 && !usedMockFallback) {
        setParsePhase('Finding listing photos…');
        const gallery = await fetchListingGalleryImages(url);
        scrapedImages = rankListingPhotoUrls(gallery.filter((u) => isValidImageUrl(u)));
        if (scrapedImages.length) {
          meta = { ...meta, cover_image: scrapedImages[0], images: scrapedImages };
        }
      }

      // Never import Unsplash / mock stock onto a live listing.
      if (!usedMockFallback) {
        scrapedImages = scrapedImages.filter((u) => !isStockPlaceholderUrl(u));
      }

      const coverUrl = scrapedImages[0] || null;
      const roomLabels = ['Exterior', 'Living Room', 'Kitchen', 'Master Bedroom', 'Bedroom', 'Bathroom', 'Dining Room', 'Garden', 'Other'];

      // Proxy preview immediately; then await server rehost so we only keep HapSTR URLs.
      if (coverUrl && !thumbnailFile) {
        setCoverPhotoError(false);
        setThumbnailPreview(displayablePhotoUrl(coverUrl) || coverUrl);
      }
      if (scrapedImages.length > 0 && !usedMockFallback) {
        setPhotoImportNotice('Saving listing photos to HapSTR…');
        setParsePhase('Saving listing photos…');
        const { map: rehostMap, errors: rehostErrors } = await rehostListingPhotosDetailed(
          scrapedImages.slice(0, 8),
        );
        if (rehostErrors.length) {
          console.warn('[import] rehostListingImages per-image errors', rehostErrors);
        }
        let hostedList = scrapedImages
          .map((u) => rehostMap[u])
          .filter((u) => isHostedUrl(u));
        // Cover = top-scored original that successfully rehosted.
        let hostedCover = pickHostedCover(rehostMap, scrapedImages) || hostedList[0] || '';

        // If gallery rehost failed, try a fresh ranked gallery lookup once more.
        if (!hostedList.length) {
          const gallery = await fetchListingGalleryImages(url);
          const retry = rankListingPhotoUrls(gallery).slice(0, 4);
          if (retry.length) {
            const { map: ogMap, errors: ogErrors } = await rehostListingPhotosDetailed(retry);
            if (ogErrors.length) console.warn('[import] gallery rehost errors', ogErrors);
            hostedList = retry.map((u) => ogMap[u]).filter((u) => isHostedUrl(u));
            hostedCover = pickHostedCover(ogMap, retry) || hostedList[0] || '';
          }
        }

        if (hostedList.length) {
          setParsedPhotos(hostedList.map((imageUrl, i) => ({
            id: genToken(),
            url: imageUrl,
            file: null,
            caption: `Photo ${i + 1}`,
            room: roomLabels[i] || 'Other',
            customLabel: '',
          })));
          if (!thumbnailFile && hostedCover) {
            setCoverPhotoError(false);
            setThumbnailPreview(hostedCover);
          }
          setPhotoImportNotice(null);
        } else {
          // Do not keep hotlink-blocked Zillow URLs in gallery state — they render blank.
          setParsedPhotos([]);
          if (!thumbnailFile) {
            setThumbnailPreview(null);
            setCoverPhotoError(true);
          }
          const detail = rehostErrors[0]?.error ? ` (${rehostErrors[0].error})` : '';
          setPhotoImportNotice(
            `Cover photo upload failed${detail}. Upload a cover photo manually.`,
          );
        }
      } else if (scrapedImages.length === 0) {
        setParsedPhotos([]);
        if (!thumbnailFile) {
          setThumbnailPreview(null);
        }
        setPhotoImportNotice(
          usedMockFallback
            ? null
            : 'No listing gallery photos found. Upload photos to showcase this property.',
        );
      }

      const forcedDemoCoords = isDemoMockupListingUrl(url) ? DEMO_MOCKUP_COORDS : null;
      const parsedCoords = forcedDemoCoords || parseCoordPair(meta.lat, meta.lng);
      const usedSfDefault = !parsedCoords && !parseCoordPair(form.lat, form.lng);
      const existingCoords = parseCoordPair(form.lat, form.lng);
      const nextCoords = parsedCoords || existingCoords || DEFAULT_MAP_COORDS;

      setForm((f) => {
        // Never copy third-party listing-agent contact from Zillow/MLS — keep the
        // signed-in realtor's own card fields (or whatever they already typed).
        const hoaRaw = meta.hoa_fee != null && meta.hoa_fee !== '' ? cleanFormText(String(meta.hoa_fee)) : '';
        const hoaLooksZero = /^\$?0(\.0+)?(\s*\/?\s*mo)?$/i.test(hoaRaw);
        const nextPrice = cleanFormText(meta.price) || f.price;
        const estPay = f.estimated_monthly_payment
          || (nextPrice ? (formatMonthlyPayment(estimateMonthlyPayment(nextPrice)) || '') : '');
        const agent = mergeAgentFieldsWithProfile(f, user);
        return {
          title: cleanFormText(meta.title) || f.title,
          address: cleanFormText(meta.address) || f.address,
          description: meta.description && !isBlockedText(meta.description) ? cleanFormText(meta.description) || f.description : f.description,
          price: nextPrice,
          beds: meta.beds != null ? String(meta.beds) : f.beds,
          baths: meta.baths != null ? String(meta.baths) : f.baths,
          sqft: meta.sqft != null ? String(meta.sqft) : f.sqft,
          lat: String(nextCoords.lat),
          lng: String(nextCoords.lng),
          property_type: cleanFormText(meta.property_type) || f.property_type,
          year_built: meta.year_built != null ? String(meta.year_built) : f.year_built,
          hoa_fee: hoaRaw && !hoaLooksZero ? hoaRaw : f.hoa_fee,
          estimated_monthly_payment: estPay,
          ...agent,
        };
      });

      const listedDate = resolveListedDate({
        listedDate: meta.listed_date,
        daysOnMarket: meta.days_on_market
      });
      setListingMeta({
        mls_link: url,
        listed_date: listedDate
      });

      if (useDemoMockupDirect) applyDemoMockupMedia();

      setParsed(true);
      track('listing_url_parsed', { partial: needsClientEnrichment(meta), enriched: Boolean(meta.enriched) });
      const stillPartial = needsClientEnrichment(meta);
      toast({
        title: usedMockFallback ?
        'Sample details filled in' :
        stillPartial || usedSfDefault ?
        'Partial details filled in' :
        'Listing parsed',
        description: usedMockFallback ?
        intentionalEmptyMock || url === DEMO_MOCKUP_LISTING_URL
          ? 'Demo mockup loaded from the Mount Vernon Ave Zillow listing. Edit details before publishing.'
          : 'URL was missing or not valid — sample property details were used. Edit them before publishing.' :
        usedSfDefault ?
        'Coordinates were missing from the listing link — map pin defaults to San Francisco. Adjust on the next step.' :
        stillPartial ?
        'Some fields could not be found automatically. Review price, beds, baths, sqft, and location below.' :
        meta.enriched || meta.blocked ?
        'Property details were filled in using the listing link and AI lookup.' :
        'Property details were filled in from the link.'
      });
      const advanceTitle = meta.title || (meta.address ? titleFromAddress(meta.address) : '') || form.title;
      if (advanceTitle?.trim()) {
        advanceAfterParseRef.current = {
          lat: String(nextCoords.lat),
          lng: String(nextCoords.lng)
        };
      }
    } catch (err) {
      console.error('Listing URL parse failed:', err);
      const fallback = parseAddressFromListingUrl(url);
      if (fallback.address) {
        const title = titleFromAddress(fallback.address);
        const existingCoords = parseCoordPair(form.lat, form.lng);
        const nextCoords = existingCoords || DEFAULT_MAP_COORDS;
        setForm((f) => {
          return {
            ...f,
            title: title || f.title,
            address: fallback.address || f.address,
            lat: String(nextCoords.lat),
            lng: String(nextCoords.lng)
          };
        });
        setListingMeta({ mls_link: url, listed_date: null });
        setParsed(true);
        toast({
          title: 'Partial details filled in',
          description: 'Address was extracted from the link. Map pin defaults to San Francisco if coordinates are missing — adjust on the next step.'
        });
        if ((title || form.title)?.trim()) {
          advanceAfterParseRef.current = {
            lat: String(nextCoords.lat),
            lng: String(nextCoords.lng)
          };
        }
        return;
      }

      if (!formHasTypedDetails(form)) {
        const meta = applyDemoMockupPinCoords(
          applyUrlFallback(buildDefaultMockListingMeta(url, {}), url),
          url,
        );
        const nextCoords = isDemoMockupListingUrl(url)
          ? DEMO_MOCKUP_COORDS
          : coordsOrSanFrancisco(meta.lat, meta.lng);
        // Stock Unsplash fills are demo-only — never write them onto live listings.
        const allowStock = isDemo || isDemoMockupListingUrl(url);
        const demoImages = allowStock
          ? (meta.images || []).filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u))
          : [];
        const roomLabels = ['Exterior', 'Living Room', 'Kitchen', 'Master Bedroom', 'Bedroom', 'Bathroom', 'Dining Room', 'Garden', 'Other'];
        setParsedPhotos(demoImages.map((imageUrl, i) => ({
          id: genToken(),
          url: imageUrl,
          file: null,
          caption: `Photo ${i + 1}`,
          room: roomLabels[i] || 'Other',
          customLabel: ''
        })));
        if (demoImages[0] && !thumbnailFile) {
          setCoverPhotoError(false);
          setThumbnailPreview(demoImages[0]);
        }
        setForm((f) => {
          const nextPrice = cleanFormText(meta.price) || f.price;
          const hoaRaw = meta.hoa_fee != null && meta.hoa_fee !== '' ? cleanFormText(String(meta.hoa_fee)) : '';
          const hoaLooksZero = /^\$?0(\.0+)?(\s*\/?\s*mo)?$/i.test(hoaRaw);
          return {
            title: cleanFormText(meta.title) || f.title,
            address: cleanFormText(meta.address) || f.address,
            description: cleanFormText(meta.description) || f.description,
            price: nextPrice,
            beds: meta.beds != null ? String(meta.beds) : f.beds,
            baths: meta.baths != null ? String(meta.baths) : f.baths,
            sqft: meta.sqft != null ? String(meta.sqft) : f.sqft,
            lat: String(nextCoords.lat),
            lng: String(nextCoords.lng),
            property_type: cleanFormText(meta.property_type) || f.property_type,
            year_built: meta.year_built != null ? String(meta.year_built) : f.year_built,
            hoa_fee: hoaRaw && !hoaLooksZero ? hoaRaw : f.hoa_fee,
            estimated_monthly_payment: f.estimated_monthly_payment
              || (nextPrice ? (formatMonthlyPayment(estimateMonthlyPayment(nextPrice)) || '') : ''),
            // Prefill from the signed-in realtor — never import MLS agent contact.
            ...mergeAgentFieldsWithProfile(f, user),
          };
        });
        setListingMeta({
          mls_link: url,
          listed_date: resolveListedDate({
            listedDate: meta.listed_date,
            daysOnMarket: meta.days_on_market
          })
        });
        setParsed(true);
        toast({
          title: 'Sample details filled in',
          description: 'Could not parse this link — sample property details were used. Edit them before publishing.'
        });
        advanceAfterParseRef.current = {
          lat: String(nextCoords.lat),
          lng: String(nextCoords.lng)
        };
        return;
      }

      setParsed(false);
      toast({
        title: 'Could not parse listing',
        description: err?.message || 'Try a Zillow, Redfin, or Realtor.com link, or enter details manually.',
        variant: 'destructive'
      });
    } finally {
      setParsing(false);
      setParsePhase('');
    }
  };

  // Listing URL is optional — title + address is enough to continue to 3D.
  const propertyInfoReady = Boolean(form.title?.trim() && form.address?.trim());
  const missingPropertyHints = [
    !businessCardPreview ? 'business card' : null,
    !form.title?.trim() ? 'property title' : null,
    !form.address?.trim() ? 'address' : null,
  ].filter(Boolean);
  const enterSpatialPhase = async (coordOverride = null) => {
    if (!businessCardPreview || !propertyInfoReady) {
      setDetailsStep(businessCardPreview ? 2 : 1);
      setSetupError(
        !businessCardPreview
          ? 'Upload your business card to continue.'
          : `Add ${missingPropertyHints.filter((h) => h !== 'business card').join(' and ') || 'property title and address'} to continue.`
      );
      setPhase('details');
      return;
    }
    setSetupError('');
    const latSrc = coordOverride?.lat ?? form.lat;
    const lngSrc = coordOverride?.lng ?? form.lng;
    let coords = parseCoordPair(latSrc, lngSrc);

    // Geocode the typed address when coords are missing or still the SF fallback.
    const address = form.address?.trim();
    if (address && (!coords || isDefaultSanFranciscoPin(coords))) {
      try {
        const hit = await geocodeAddress(address);
        if (hit && Number.isFinite(hit.lat) && Number.isFinite(hit.lng)) {
          coords = { lat: hit.lat, lng: hit.lng };
        }
      } catch {
        // keep existing / fallback
      }
    }
    if (!coords) coords = { ...DEFAULT_MAP_COORDS };

    setForm((f) => ({
      ...f,
      lat: String(coords.lat),
      lng: String(coords.lng),
    }));
    const next = {
      lat: coords.lat,
      lng: coords.lng,
      rotation: spatialPosition.rotation || showcase?.rotation || 0,
      elevationOffset: spatialPosition.elevationOffset ?? showcase?.elevation_offset ?? 0,
      scale: spatialPosition.scale || showcase?.scale || 1,
    };
    setSpatialPosition(next);
    setInitialSpatialPosition({ ...next });
    setActiveTool(null);
    onPhaseChange?.('spatial');
    setPhase('spatial');
  };

  // Imported details stay on step 2 so the realtor can review them before continuing.

  const handleSpatialPositionChange = useCallback((next) => {
    setSpatialPosition(next);
    if (Number.isFinite(next.lat) && Number.isFinite(next.lng)) {
      setForm((f) => ({
        ...f,
        lat: String(Number(next.lat.toFixed(6))),
        lng: String(Number(next.lng.toFixed(6)))
      }));
    }
  }, []);

  const {
    onMove, onRotate, onElevation, onScale, onReset
  } = useListingUploadMapControls({
    position: spatialPosition,
    onPositionChange: handleSpatialPositionChange,
    moveStep,
    initialPosition: initialSpatialPosition
  });

  const previewModelType = zipModelEntry?.ext || (
  modelFile ? modelFile.name.split('.').pop().toLowerCase() : null) ||
  showcase?.model_type ||
  '';
  const hasPreviewModel = Boolean(
    (modelFile || showcase?.model_url) && isPreviewableModelType(previewModelType)
  );

  // Keep map pin in sync when lat/lng are typed in the left panel
  useEffect(() => {
    if (phase !== 'spatial') return;
    const lat = parseFloat(form.lat);
    const lng = parseFloat(form.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    setSpatialPosition((prev) => {
      if (Math.abs((prev.lat || 0) - lat) < 1e-8 && Math.abs((prev.lng || 0) - lng) < 1e-8) {
        return prev;
      }
      return { ...prev, lat, lng };
    });
  }, [form.lat, form.lng, phase]);

  // Seed reset baseline when opened directly into spatial (e.g. listings map action)
  useEffect(() => {
    if (initialPhase !== 'spatial') return;
    const lat = parseFloat(form.lat);
    const lng = parseFloat(form.lng);
    const next = {
      lat: Number.isFinite(lat) ? lat : Number(showcase?.lat) || NaN,
      lng: Number.isFinite(lng) ? lng : Number(showcase?.lng) || NaN,
      rotation: showcase?.rotation || 0,
      elevationOffset: showcase?.elevation_offset || 0,
      scale: showcase?.scale || 1
    };
    setSpatialPosition(next);
    setInitialSpatialPosition({ ...next });
  }, []);

  const handlePublish = async () => {
    const alignPos = Number.isFinite(spatialPosition.lat) && Number.isFinite(spatialPosition.lng) ?
    spatialPosition :
    null;
    await doPublish(alignPos);
  };

  const doPublish = async (alignPos) => {
    if (cardState === 'upload_failed') {
      setDetailsStep(1);
      setSetupError('Your business card did not upload. Try again or remove it to continue.');
      setPhase('details');
      return;
    }
    if (!businessCardPreview || !propertyInfoReady) {
      setDetailsStep(businessCardPreview ? 2 : 1);
      setSetupError(
        !businessCardPreview
          ? 'Upload your business card to continue.'
          : `Add ${missingPropertyHints.filter((h) => h !== 'business card').join(' and ') || 'property title and address'} to continue.`
      );
      setPhase('details');
      return;
    }
    setUploading(true);
    const shouldOfferProfile =
    !isEdit &&
    !wasProfileOnboardingDismissed() &&
    realtorProfileIncomplete(user, { isDemo });
    // Live: only on the first real listing. Demo: offer once after first demo publish in session.
    // Guests skip realtor profile onboarding — they go straight to the buyer workspace.
    const isFirstLiveListing = !isDemo && !hasPublishedLiveListing();
    const offerProfileAfterPublish = shouldOfferProfile &&
    !isGuestPublisher && (
    isDemo || isFirstLiveListing);

    const finishWithOptionalProfile = (published = null) => {
      if (offerProfileAfterPublish) {
        requestProfileOnboarding();
      }
      const coverForShare = published.thumbnailUrl
        || (thumbnailPreview && !String(thumbnailPreview).startsWith('blob:') ? thumbnailPreview : null);
      const listing = published?.shareToken ?
      {
        id: published.showcaseId,
        title: form.title,
        address: form.address,
        price: form.price,
        share_token: published.shareToken,
        realtor_share_count: 0,
        created_by_id: user?.id || null,
        thumbnail_url: coverForShare,
        cover_image_url: coverForShare,
        cover_image: coverForShare,
        mls_link: published.mlsLink || listingMeta.mls_link || listingUrl.trim() || null,
      } :
      null;
      if (listing) {
        if (!isEdit) clearDraft(draftKey);
        track('listing_published', { is_edit: Boolean(published?.isEdit), is_demo: isDemo, has_model: Boolean(published?.modelUrl) });
        setPublishedListing(listing);
        onPhaseChange?.('success');
        setPhase('success');
        // Stay on the publish success screen — Buyer View is opt-in via the links below.
        return;
      }
      if (typeof onFirstListingPublished === 'function') onFirstListingPublished(published);else
      onClose();
    };

    try {
      let model_url = null;
      let model_type = null;
      const business_card_url = await resolveBusinessCardUrl();
      if (!business_card_url) throw new Error('A business card is required. Please upload it again.');
      const flyerUrls = [];
      for (const flyer of flyers) {
        try {
          let url = flyer.url;
          if (!url && flyer.file) {
            const { file_url } = await base44.integrations.Core.UploadFile({ file: flyer.file });
            url = file_url;
          }
          if (url) flyerUrls.push(url);
        } catch (err) {
          console.error('Flyer upload failed:', err);
        }
      }

      if (modelFile) {
        const uploaded = await uploadModelFileToHost(modelFile, zipModelEntry);
        model_url = uploaded.file_url;
        model_type = uploaded.model_type;
      } else {
        const persisted = resolvePersistedModelUrl(showcase?.model_url, showcase?.model_type);
        model_url = persisted.model_url;
        model_type = persisted.model_type;
      }

      if (isDemo) {
        let thumbnail_url = showcase?.thumbnail_url || null;
        if (thumbnailFile) {
          const { file_url } = await base44.integrations.Core.UploadFile({ file: thumbnailFile });
          thumbnail_url = file_url;
        } else if (thumbnailPreview && !thumbnailPreview.startsWith('blob:')) {
          thumbnail_url = thumbnailPreview;
        }

        const payload = {
          ...form,
          lat: alignPos?.lat ?? (form.lat ? Number(form.lat) : null),
          lng: alignPos?.lng ?? (form.lng ? Number(form.lng) : null),
          beds: form.beds ? Number(form.beds) : null,
          baths: form.baths ? Number(form.baths) : null,
          sqft: form.sqft ? Number(form.sqft) : null,
          property_type: optionalString(form.property_type),
          year_built: form.year_built ? Number(form.year_built) : null,
          hoa_fee: optionalString(form.hoa_fee),
          estimated_monthly_payment: optionalString(form.estimated_monthly_payment),
          realtor_name: optionalString(form.realtor_name),
          realtor_photo_url: isValidImageUrl(form.realtor_photo_url) ? form.realtor_photo_url : '',
          realtor_email: optionalEmail(form.realtor_email) || '',
          realtor_phone: optionalString(form.realtor_phone),
          realtor_license_info: optionalString(form.realtor_license_info),
          ...(alignPos ? {
            rotation: alignPos.rotation,
            elevation_offset: alignPos.elevationOffset,
            scale: alignPos.scale,
            last_position_update: new Date().toISOString()
          } : {}),
          ...(isEdit ?
          { model_url: model_url ?? null, model_type: model_type ?? null } :
          model_url ? { model_url, model_type } : {}),
          ...(thumbnail_url ? {
            thumbnail_url,
            cover_image_url: thumbnail_url,
            cover_image: thumbnail_url,
          } : {}),
          ...(business_card_url ? { business_card_url } : {}),
          ...(flyerUrls.length ? { flyers: flyerUrls } : {}),
          ...(listingMeta.mls_link || listingUrl.trim() ? { mls_link: listingMeta.mls_link || listingUrl.trim() } : {}),
          ...(listingMeta.listed_date ? { listed_date: listingMeta.listed_date } : {}),
          updated_date: new Date().toISOString()
        };

        if (isEdit) {
          const shareToken = showcase.share_token || genToken();
          updateDemoShowcase(showcase.id, {
            ...payload,
            ...(showcase.share_token ? {} : { share_token: shareToken })
          });
          qc.setQueryData(DEMO_SHOWCASES_QUERY_KEY, getDemoShowcases());
          toast({
            title: 'Listing updated',
            description: model_url ?
            '3D model uploaded and saved permanently.' :
            'Listing saved.'
          });
          finishWithOptionalProfile({
            shareToken,
            showcaseId: showcase.id,
            isEdit: true,
            modelUrl: model_url,
            thumbnailUrl: thumbnail_url,
            mlsLink: listingMeta.mls_link || listingUrl.trim() || null,
          });
          return;
        }

        const shareToken = genToken();
        const demoId = `demo-showcase-${Date.now()}`;
        addDemoShowcase({
          ...payload,
          id: demoId,
          title: payload.title || 'New Demo Listing',
          share_token: shareToken,
          view_count: 0,
          status: 'active',
          created_date: new Date().toISOString()
        });

        qc.setQueryData(DEMO_SHOWCASES_QUERY_KEY, getDemoShowcases());
        toast({
          title: 'Listing published',
          description: model_url ?
          '3D model uploaded and saved permanently.' :
          'Listing saved.'
        });
        finishWithOptionalProfile({
          shareToken,
          showcaseId: demoId,
          isEdit: false,
          modelUrl: model_url,
          thumbnailUrl: thumbnail_url,
          mlsLink: listingMeta.mls_link || listingUrl.trim() || null,
        });
        return;
      }

      // Delete any previously-saved gallery photos the realtor removed in this session
      const removedPhotoIds = originalPhotoIds.current.filter((id) => !parsedPhotos.some((p) => p.id === id));
      if (removedPhotoIds.length > 0) {
        await Promise.all(removedPhotoIds.map((id) => base44.entities.DesignIdea.delete(id).catch(() => {})));
      }

      const externalUrls = [];
      if (!thumbnailFile && thumbnailPreview && !thumbnailPreview.startsWith('blob:') && !/base44\.(app|com)/i.test(thumbnailPreview)) {
        externalUrls.push(thumbnailPreview);
      }
      parsedPhotos.forEach((p) => {
        if (!p.file && p.url && !/base44\.(app|com)/i.test(p.url)) externalUrls.push(p.url);
      });
      const [rehostRes, uploadedManualPhotos] = await Promise.all([
      externalUrls.length > 0 ?
      base44.functions.invoke('rehostListingImages', { urls: externalUrls }).catch((err) => {
        console.error('rehostListingImages invoke failed:', err);
        return { data: null };
      }) :
      Promise.resolve({ data: null }),
      // Best-effort: one bad manual upload must not abort the whole publish.
      Promise.all(parsedPhotos.filter((p) => p.file).map(async (p) => {
        try {
          const { file_url } = await base44.integrations.Core.UploadFile({ file: p.file });
          return { id: p.id, url: file_url };
        } catch (err) {
          console.error('Manual gallery photo upload failed:', err);
          return { id: p.id, url: null, error: true };
        }
      }))]
      );
      let rehostMap = {};
      const rehostBody = rehostRes?.data ?? rehostRes;
      const rehostResults = Array.isArray(rehostBody?.results) ? rehostBody.results : [];
      rehostResults.forEach((r) => {
        // Only map successful rehosts — keep failures absent so callers can detect them.
        if (r?.original && r.url && !r.error && isBase44HostedUrl(r.url)) rehostMap[r.original] = r.url;
      });
      const uploadedManualMap = {};
      let manualPhotoFailures = 0;
      uploadedManualPhotos.forEach((u) => {
        if (u.url) uploadedManualMap[u.id] = u.url;else
        manualPhotoFailures += 1;
      });

      const failedRehosts = rehostResults.filter((r) => !r.url || r.error).length;
      if (failedRehosts > 0) {
        console.error('Listing photo rehost failures:', rehostResults.filter((r) => !r.url || r.error));
      }
      const coverNeedsRehost = Boolean(
        !thumbnailFile &&
        thumbnailPreview &&
        !thumbnailPreview.startsWith('blob:') &&
        !isHostedUrl(thumbnailPreview)
      );
      const coverRehostFailed = coverNeedsRehost && !isHostedUrl(rehostMap[thumbnailPreview]);
      const importedPhotosNeedRehost = parsedPhotos.filter(
        (p) => !p.file && p.url && !isHostedUrl(p.url)
      );
      const importedPhotoFailures = importedPhotosNeedRehost.filter(
        (p) => !isHostedUrl(rehostMap[p.url])
      ).length;
      const photoUploadFailed = failedRehosts > 0 ||
      externalUrls.length > 0 && rehostResults.length === 0 ||
      coverRehostFailed ||
      importedPhotoFailures > 0 ||
      manualPhotoFailures > 0;

      let thumbnail_url = showcase?.thumbnail_url || null;
      if (thumbnailFile) {
        try {
          const { file_url } = await base44.integrations.Core.UploadFile({ file: thumbnailFile });
          thumbnail_url = file_url;
        } catch (err) {
          console.error('Cover photo upload failed:', err);
          // Keep prior thumbnail if any; surface via photoUploadFailed toast below.
        }
      } else if (thumbnailPreview && !thumbnailPreview.startsWith('blob:')) {
        // Only persist HapSTR-hosted covers — never third-party CDN URLs (hotlink-blocked).
        const rehosted = rehostMap[thumbnailPreview];
        if (isHostedUrl(rehosted)) thumbnail_url = rehosted;
        else if (isHostedUrl(thumbnailPreview)) thumbnail_url = thumbnailPreview;
      }
      // If no dedicated cover was set, use the first hosted gallery photo.
      if (!thumbnail_url && parsedPhotos.length > 0) {
        const first = parsedPhotos.find((p) => {
          if (p.file) return Boolean(uploadedManualMap[p.id]);
          if (p.existing && isHostedUrl(p.url)) return true;
          return Boolean(isHostedUrl(rehostMap[p.url]) || isHostedUrl(p.url));
        });
        if (first) {
          if (first.file) thumbnail_url = uploadedManualMap[first.id];
          else if (isHostedUrl(first.url)) thumbnail_url = first.url;
          else thumbnail_url = rehostMap[first.url] || null;
        }
      }

      const payload = {
        ...form,
        lat: alignPos?.lat ?? (form.lat ? Number(form.lat) : null),
        lng: alignPos?.lng ?? (form.lng ? Number(form.lng) : null),
        beds: form.beds ? Number(form.beds) : null,
        baths: form.baths ? Number(form.baths) : null,
        sqft: form.sqft ? Number(form.sqft) : null,
        property_type: optionalString(form.property_type),
        year_built: form.year_built ? Number(form.year_built) : null,
        hoa_fee: optionalString(form.hoa_fee),
        estimated_monthly_payment: optionalString(form.estimated_monthly_payment),
        realtor_name: optionalString(form.realtor_name),
        realtor_photo_url: isValidImageUrl(form.realtor_photo_url) ? form.realtor_photo_url : '',
        realtor_email: optionalEmail(form.realtor_email) || '',
        realtor_phone: optionalString(form.realtor_phone),
        realtor_license_info: optionalString(form.realtor_license_info),
        ...(alignPos ? {
          rotation: alignPos.rotation,
          elevation_offset: alignPos.elevationOffset,
          scale: alignPos.scale,
          last_position_update: new Date().toISOString()
        } : {}),
        ...(isEdit ?
        { model_url: model_url ?? null, model_type: model_type ?? null } :
        model_url ? { model_url, model_type } : {}),
        ...(thumbnail_url ? {
          thumbnail_url,
          cover_image_url: thumbnail_url,
          cover_image: thumbnail_url,
        } : {}),
        ...(business_card_url ? { business_card_url } : {}),
        ...(flyerUrls.length ? { flyers: flyerUrls } : {}),
        ...(listingMeta.mls_link || listingUrl.trim() ? { mls_link: listingMeta.mls_link || listingUrl.trim() } : {}),
        ...(listingMeta.listed_date ? { listed_date: listingMeta.listed_date } : {})
      };

      let showcaseId;
      let shareToken;
      if (isEdit) {
        if (isGuestPublisher) {
          toast({
            title: 'Sign in to edit',
            description: 'Guest listings cannot be edited until you sign in to claim them.',
            variant: 'destructive'
          });
          return;
        }
        shareToken = showcase.share_token || genToken();
        await base44.entities.Showcase.update(showcase.id, {
          ...payload,
          ...(showcase.share_token ? {} : { share_token: shareToken })
        });
        showcaseId = showcase.id;
      } else {
        shareToken = genToken();
        let preexistingShowcases = [];
        if (user?.id) {
          preexistingShowcases = await base44.entities.Showcase.filter(
            { created_by_id: user.id },
            '-created_date',
            100
          ).catch(() => []);
        }

        let guestClaimId = null;
        if (isGuestPublisher) {
          ensureGuestClaim();
          refreshGuestClaim?.();
          guestClaimId = await getGuestClaimId();
          const guestExisting = await base44.entities.Showcase.filter(
            { guest_claim_id: guestClaimId },
            '-created_date',
            6
          ).catch(() => []);
          if ((guestExisting || []).length >= 5) {
            toast({
              title: 'Guest listing limit reached',
              description: 'Guests can publish up to 5 listings. Create a free account to remove the limit and keep your listings.',
              variant: 'destructive'
            });
            return;
          }
        }

        const created = await base44.entities.Showcase.create({
          ...payload,
          share_token: shareToken,
          view_count: 0,
          status: 'active',
          is_sample: false,
          ...(guestClaimId ? { guest_claim_id: guestClaimId } : {})
        });
        showcaseId = created.id;
        shareToken = created.share_token || shareToken;

        const sampleIds = markRealtorLiveListingPublished(preexistingShowcases);
        // Best-effort cleanup of remembered mockup listings from the realtor portal.
        await Promise.all(
          sampleIds.
          filter((id) => id && id !== String(showcaseId)).
          map((id) => base44.entities.Showcase.delete(id).catch(() => null))
        );
      }

      if (parsedPhotos.length > 0) {
        // Gallery writes are best-effort — never fail the listing publish because of photos.
        await Promise.all(parsedPhotos.map(async (photo) => {
          const roomLabel = photo.room === 'Other' ? photo.customLabel || 'Other' : photo.room || 'Other';
          try {
            if (photo.existing) {
              await base44.entities.DesignIdea.update(photo.id, {
                room: roomLabel,
                title: photo.caption || `${roomLabel} Photo`
              });
              return;
            }
            const finalUrl = photo.file
              ? uploadedManualMap[photo.id]
              : (rehostMap[photo.url] || (isValidImageUrl(photo.url) ? photo.url : null));
            if (!finalUrl) return;
            await base44.entities.DesignIdea.create({
              showcase_id: showcaseId,
              title: photo.caption || `${roomLabel} Photo`,
              room: roomLabel,
              image_url: finalUrl,
              type: 'upload',
              description: photo.file ? 'Manually uploaded' : 'Imported from MLS listing',
              author_name: photo.file ? 'Manual Upload' : 'MLS Import'
            });
          } catch (err) {
            console.error('Gallery photo save failed:', err);
          }
        }));
      }

      // Persist the submitted listing URL to the realtor-owned history layer
      // (independent of this Showcase's lifecycle).
      const submittedUrl = listingMeta.mls_link || listingUrl.trim();
      if (submittedUrl) {
        recordListingUrl({
          url: submittedUrl,
          source: 'pasted_url',
          showcaseId,
          showcaseToken: shareToken,
        });
      }

      if (isAuthenticated) {
        await persistRealtorAgentProfile(user, form, {
          updateMe: (patch) => base44.auth.updateMe(patch),
        });
      }

      qc.invalidateQueries({ queryKey: ['showcases'] });
      toast({
        title: isEdit ? 'Listing updated' : 'Listing published',
        description: model_url ? 'Property and 3D model saved successfully.' : 'Property saved successfully.'
      });
      if (photoUploadFailed || !thumbnail_url) {
        toast({
          title: !thumbnail_url ? 'Cover photo missing' : 'Some photos could not be imported',
          description: 'Your listing was saved. Upload a cover photo manually if the gallery is empty.',
        });
      }
      finishWithOptionalProfile({
        shareToken,
        showcaseId,
        isEdit,
        modelUrl: model_url,
        thumbnailUrl: thumbnail_url,
        mlsLink: listingMeta.mls_link || listingUrl.trim() || null,
      });
      qc.invalidateQueries({ queryKey: ['listing-cover', showcaseId] });
      qc.invalidateQueries({ queryKey: ['share-cover', showcaseId] });
    } catch (err) {
      console.error('Publish failed:', err);
      if (typeof window !== 'undefined' && window.posthog?.captureException) {
        window.posthog.captureException(err, { extra: { context: 'listing_publish' } });
      }
      toast({
        title: 'Save failed',
        description: err.message || 'Could not save this listing. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setUploading(false);
    }
  };

  const finishSuccessFlow = useCallback(() => {
    if (typeof onFirstListingPublished === 'function') {
      onFirstListingPublished({
        shareToken: publishedListing?.share_token,
        showcaseId: publishedListing?.id,
        isEdit
      });
    } else {
      onClose();
    }
  }, [onFirstListingPublished, publishedListing, isEdit, onClose]);




  if (phase === 'spatial' || phase === 'success') {
    const successPanel =
    <div className={`flex flex-col min-h-0 h-full flex-1 ${embedded ? 'bg-white text-gray-900 rounded-[26px] overflow-hidden shadow-2xl' : ''}`}>
        <div className={`flex items-center justify-between px-4 py-3 border-b shrink-0 ${embedded ? 'border-gray-100' : 'border-border/50'}`}>
          <div>
            <h2 className={`font-display font-bold ${embedded ? 'text-gray-900' : 'text-foreground'}`}>
              Listing published
            </h2>
            <p className={`text-xs mt-0.5 ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`}>
              Share it with buyers whenever you&apos;re ready.
            </p>
          </div>
          <button type="button" onClick={finishSuccessFlow} className={`p-1.5 rounded-lg transition-colors ${embedded ? 'hover:bg-gray-100' : 'hover:bg-secondary'}`} aria-label="Close">
            <X className={`w-4 h-4 ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`} />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col gap-4 p-4 overflow-y-auto overscroll-contain">
          {/* Daisy polish (8 Dec 2026): one calm card. "Live" line + the listing checklist with a 5-step bar.
              The old green "Upload successful" title repeated the "Listing published" header above it. */}
          <div data-testid="listing-live" className="shrink-0 overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white">
            <div className="flex items-start gap-3 px-4 py-3.5">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF5EF] text-[#1F5A3D]" aria-hidden="true">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <p className="min-w-0 text-[14px] leading-5 text-[#1A1A2E]">
                <span className="sr-only">Upload successful. </span>
                <span className="font-semibold">{publishedListing?.title || form.title || 'Your listing'}</span> is live on the map.
                {publishedListing?.share_token &&
              <>
                    {' '}
                    <a
                  href={buyerViewPath(publishedListing.share_token)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#1A1A2E] underline decoration-[#CFC3B4] underline-offset-4 transition-colors duration-150 hover:decoration-[#1A1A2E]">
                      Open buyer view
                    </a>
                  </>
              }
              </p>
            </div>

          {publishedListing ? (() => {
            const check = listingChecklist({
              title: publishedListing.title,
              address: publishedListing.address,
              price: publishedListing.price,
              share_token: publishedListing.share_token,
              thumbnail_url: publishedListing.thumbnail_url,
              lat: Number.isFinite(spatialPosition.lat) ? spatialPosition.lat : form.lat,
              lng: Number.isFinite(spatialPosition.lng) ? spatialPosition.lng : form.lng,
            });
            const left = check.items.filter((i) => !i.done);
            return (
              <div data-testid="listing-checklist" className="border-t border-[#E4DCD2] bg-[#FAF7F2] px-4 py-3.5 text-[14px] leading-5 text-[#1A1A2E]">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{left.length ? `${check.done} of ${check.total} ready` : 'Everything is ready to share'}</p>
                  <div className="hk-seg w-24 shrink-0" aria-hidden="true">
                    {check.items.map((i) => <span key={i.key} data-done={i.done ? 'true' : 'false'} />)}
                  </div>
                </div>
                {left.length ? (
                  <ul className="mt-2 space-y-1.5">
                    {left.map((i) => (
                      <li key={i.key} className="flex items-start gap-2 text-[#5B5666]">
                        <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#CFC3B4]" aria-hidden="true" />
                        <span><span className="font-semibold text-[#1A1A2E]">{i.label}:</span> {i.hint}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })() : null}
          </div>

          {/* One scroller (this content area): a nested scroller left the QR code in a tiny box on short screens. */}
          {publishedListing &&
        <div className="shrink-0 rounded-2xl border border-[#D7DEE7] bg-white shadow-sm">
              <ShareShowcasePanel showcase={publishedListing} compact />
            </div>
        }
        </div>

        <div className={`shrink-0 flex items-center justify-end gap-2 px-4 py-3 border-t ${embedded ? 'border-gray-100 bg-white' : 'border-border/50 bg-card'}`}>
          {publishedListing?.share_token &&
        <>
              {/* Was <a href="/app" target="_blank">: opened a second copy of the app. Now closes the flow in place. */}
              <button
            type="button"
            onClick={finishSuccessFlow}
            className="min-h-[44px] px-5 py-2 rounded-full text-sm font-semibold bg-primary text-white hover:bg-primary/90 transition-colors flex items-center gap-2">
            
                Done
              </button>
              <a
            href={buyerViewPath(publishedListing.share_token)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 py-2 rounded-full text-sm font-medium border border-primary text-primary hover:bg-primary/5 transition-colors flex items-center gap-2">
            
                Preview buyer view
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            </>
        }
        </div>
      </div>;


    const leftPanel = phase === 'success' ? successPanel :
    <div className={`flex flex-col min-h-0 h-full flex-1 ${embedded ? 'bg-white text-gray-900 rounded-[26px] overflow-hidden shadow-2xl' : ''}`}>
        <div className={`flex items-center justify-between px-4 py-3 border-b shrink-0 ${embedded ? 'border-gray-100' : 'border-border/50'}`}>
          <div>
            <h2 className={`font-display font-bold ${embedded ? 'text-gray-900' : 'text-foreground'}`}>
              Upload your 3D file (optional)
            </h2>
            <p className={`text-xs mt-0.5 ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`}>
              Add and align a 3D model, or publish without one.
            </p>
          </div>
          <button type="button" onClick={onClose} className={`p-1.5 rounded-lg transition-colors ${embedded ? 'hover:bg-gray-100' : 'hover:bg-secondary'}`} aria-label="Close">
            <X className={`w-4 h-4 ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`} />
          </button>
        </div>

        <ListingSetupProgress step={3} light={embedded} />
        <div className="flex-1 space-y-4 overflow-y-auto p-3 min-h-0 sm:space-y-5 sm:p-4">
          {/* The map's top chip is the single "tap to place" instruction (no duplicate here). */}

          <div className="flex flex-col gap-3 sm:flex-row">
            <ListingSetupField form={form} onChange={set} label="Latitude" name="lat" type="text" inputMode="decimal" placeholder="37.772652" half />
            <ListingSetupField form={form} onChange={set} label="Longitude" name="lng" type="text" inputMode="decimal" placeholder="-122.41952" half />
          </div>
          <p className={`-mt-2 text-[11px] sm:-mt-3 ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`}>
            Coordinates follow the pin. Edit them to fine-tune.
          </p>

          <div className="space-y-2">
            {(() => {
            const hasAttachedModel = Boolean(modelFile) ||
            Boolean(showcase?.model_url) && !isTemporaryModelUrl(showcase.model_url);
            const modelAccept = '.glb,.gltf,.obj,.fbx,.spz,.dwg,.dxf,.rvt,.skp,.3ds,.max,.zip';
            const openModelPicker = () => modelFileInputRef.current?.click();

            return (
              <>
                  <input
                  ref={modelFileInputRef}
                  type="file"
                  accept={modelAccept}
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)} />
                

                  {hasAttachedModel ?
                <>
                      <div className="flex items-center gap-2 min-w-0">

                        <button
                      type="button"
                      onClick={openModelPicker}
                      disabled={zipProcessing}
                      className="shrink-0 text-xs font-semibold text-primary hover:underline disabled:opacity-50">
                      
                          {zipProcessing ? 'Extracting…' : 'Replace'}
                        </button>
                      </div>
                      {modelFile?.name?.endsWith('.zip') && zipModelEntry &&
                  <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden />
                    Found {zipModelEntry.ext.toUpperCase()} model with textures
                  </p>
                  }
                      {modelFile?.name?.endsWith('.zip') && !zipModelEntry && !zipProcessing &&
                  <p className="text-xs text-amber-600 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden />
                    No supported 3D model found in ZIP
                  </p>
                  }
                      {previewModelType === 'spz' &&
                  <p className="text-xs text-muted-foreground">SPZ files can be saved and downloaded. Live SPZ preview and map alignment are not available yet.</p>
                  }
                      {modelFile && ['dwg', 'dxf', 'rvt', 'skp', '3ds', 'max'].includes(modelFile.name.split('.').pop().toLowerCase()) &&
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                          CAD files are stored for download. Live 3D preview needs .glb, .gltf, .obj, or .fbx.
                        </div>
                  }
                    </> :

                <>
                      <label className={`block text-xs font-medium ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`}>
                        3D / CAD Model File (optional)
                      </label>
                      {showcase?.model_url && isTemporaryModelUrl(showcase.model_url) &&
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">
                          The previous 3D preview was temporary and has expired. Please upload the model file again to save it permanently.
                        </div>
                  }
                      <label className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-4 transition-colors sm:gap-2 sm:p-6 ${embedded ? 'border-gray-200 hover:border-primary/40 hover:bg-gray-50' : 'border-border hover:border-primary/40 hover:bg-secondary/50'}`}>
                        {zipProcessing ?
                    <><Loader2 className="h-7 w-7 animate-spin text-primary" /><p className={`text-sm ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`}>Extracting ZIP...</p></> :

                    <>
                            <Upload className={`h-6 w-6 sm:h-7 sm:w-7 ${embedded ? 'text-gray-400' : 'text-muted-foreground'}`} />
                            <div className="text-center">
                              <p className={`text-sm font-medium ${embedded ? 'text-gray-900' : 'text-foreground'}`}>
                                <span className="sm:hidden">Tap to upload model</span>
                                <span className="hidden sm:inline">Drop file here or click to browse</span>
                              </p>
                              <p className={`mt-1 text-[11px] leading-snug sm:text-xs ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`}>
                                <span className="sm:hidden">.glb · .gltf · .obj · .fbx · .zip</span>
                                <span className="hidden sm:inline">
                                  <span className="font-medium text-primary">3D:</span> .glb, .gltf, .obj, .fbx, .spz<br />
                                  <span className="font-medium text-primary">CAD:</span> .dwg, .dxf, .rvt, .skp<br />
                                  <span className="font-medium text-emerald-700">ZIP:</span> with textures
                                </span>
                              </p>
                            </div>
                          </>
                    }
                        <input type="file" accept={modelAccept} className="hidden" onChange={(e) => handleFileChange(e.target.files?.[0] || null)} />
                      </label>
                      <div className="flex flex-col items-center gap-1.5">
                        <p className={`text-xs text-center ${embedded ? 'text-gray-500' : 'text-muted-foreground'}`}>
                          No model yet? You can publish with just a map pin and add a model later.
                        </p>
                      </div>
                    </>
                }
                </>);

          })()}
          </div>

          {embedded && !hasPreviewModel &&
        <p className="text-xs text-gray-500">
              Upload a .glb, .gltf, .obj, or .fbx — alignment tools appear on the map.
            </p>
        }
        </div>

        <div className={`shrink-0 border-t px-3 py-2.5 sm:px-4 sm:py-3 ${embedded ? 'border-gray-100 bg-white' : 'border-border/50 bg-card'}`}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDetailsStep(2);
                setSetupError('');
                onPhaseChange?.('details');
                setPhase('details');
              }}
              className={`shrink-0 px-3 py-2.5 text-sm font-medium transition-colors sm:px-4 ${embedded ? 'text-gray-500 hover:text-gray-900' : 'text-muted-foreground hover:text-foreground'}`}
            >
              Back
            </button>
            {showcase?.share_token ? (
              <a
                href={buyerViewPath(showcase.share_token)}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-2 rounded-full border border-primary px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/5 sm:inline-flex"
              >
                Buyer View
              </a>
            ) : null}
            <button
              type="button"
              disabled={uploading || zipProcessing}
              onClick={handlePublish}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50 sm:flex-none sm:px-5"
            >
              {uploading ? (
                <><Loader2 className="h-4 w-4 animate-spin" />{modelFile ? 'Uploading…' : 'Saving…'}</>
              ) : (
                isEdit ? 'Save Changes' : modelFile || showcase?.model_url ? 'Publish' : 'Skip & publish'
              )}
            </button>
          </div>
          {showcase?.share_token ? (
            <a
              href={buyerViewPath(showcase.share_token)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex min-h-[40px] items-center justify-center rounded-full border border-primary/30 px-4 py-2 text-sm font-medium text-primary sm:hidden"
            >
              Buyer View
            </a>
          ) : null}
        </div>
      </div>;


    const mapPanel =
    <ListingUploadMap
      className="h-full w-full"
      position={spatialPosition}
      onPositionChange={handleSpatialPositionChange}
      modelFile={modelFile}
      zipModelEntry={zipModelEntry}
      showcase={showcase}
      activeTool={activeTool}
      onActiveToolChange={setActiveTool}
      tileOpacity={tileOpacity}
      onTileOpacityChange={setTileOpacity}
      moveStep={moveStep}
      onMoveStepChange={setMoveStep}
      showBuyerViewButton={false}
      alignControls={{
        onMove,
        onRotate,
        onScale,
        onElevation,
        onReset
      }} />;



    const uploadingOverlay = uploading ?
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 bg-black/75 backdrop-blur-sm">
        <div className="w-12 h-12 border-4 border-white/20 border-t-primary rounded-full animate-spin" />
        <p className="text-white font-semibold text-sm">Uploading model & saving…</p>
        <p className="text-white/50 text-xs">This may take a moment for large files</p>
      </div> :
    null;

    if (embedded) {
      const leftHost = resolvePortalTarget(leftPortalTarget);
      const mapHost = resolvePortalTarget(mapPortalTarget);
      if (leftHost && mapHost) {
        return (
          <>
            {createPortal(leftPanel, leftHost)}
            {createPortal(
              <div className="relative h-full w-full min-h-0 flex-1 rounded-[26px] overflow-hidden border border-white/15 bg-[#050d2a] shadow-[0_18px_60px_rgba(0,0,0,0.5)]">
                {mapPanel}
              </div>,
              mapHost
            )}
            {uploadingOverlay}
          </>
        );
      }
      // Hosts not ready yet — fall back to fullscreen so mock import never blanks the page.
    }

    return createPortal(
      <div className="realtor-shell fixed inset-0 z-[200] flex flex-col bg-background">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain md:flex-row md:overflow-hidden">
          <div className="flex min-h-0 w-full shrink-0 flex-col overflow-hidden border-b border-border/50 max-md:min-h-[min(52vh,28rem)] md:h-full md:max-h-none md:w-[400px] md:shrink-0 md:border-b-0 md:border-r lg:w-[420px]">
            {leftPanel}
          </div>
          <div className="relative min-h-0 flex-1 max-md:min-h-[38vh] md:h-auto">
            {mapPanel}
          </div>
        </div>
        {uploadingOverlay}
      </div>,
      document.body,
    );

  }

  // Portal to body so overflow/clipping in AppLayout cannot leave an unblurred strip
  // (sidebar / top chrome) around the dimmed backdrop.
  return createPortal(
    <div className="realtor-shell fixed inset-0 z-[200] flex items-stretch justify-center bg-black/50 backdrop-blur-md p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="listing-setup-heading"
        className="flex h-[100dvh] max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden rounded-none border-0 border-black/[0.06] bg-white shadow-2xl shadow-black/20 sm:h-auto sm:max-h-[90vh] sm:rounded-[28px] sm:border"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-black/[0.06] px-4 py-2.5 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <p className="mb-0.5 hidden text-[11px] font-semibold uppercase tracking-wide text-slate-600 sm:mb-0.5 sm:block sm:text-[12px]">
              {isEdit ? 'Edit listing' : 'New listing'}
            </p>
            <h2
              id="listing-setup-heading"
              className="text-[17px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[20px]"
            >
              {isEdit ? 'Edit this home' : 'Add a home'}
            </h2>
            <p className="mt-0.5 hidden text-[13px] leading-snug text-slate-500 sm:mt-1 sm:block">
              {isEdit
                ? 'Update details, then save.'
                : 'Your card, home details, then an optional 3D model — one step at a time.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup"
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ListingSetupProgress step={detailsStep} />
        <div key={detailsStep} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:space-y-4 sm:px-5 sm:py-5">
          {draftRestored && !isEdit ? (
            <div role="status" data-testid="draft-restored" className="hk-note items-center [grid-template-columns:20px_minmax(0,1fr)_auto]">
              <History aria-hidden="true" />
              <p className="min-w-0">
                <span className="font-semibold">We restored your saved home details.</span>{' '}
                <span className="text-[#5B5666]">Saved on this device only.</span>
              </p>
              <button type="button" onClick={discardDraft} className="hk-link -my-2 shrink-0">
                Start over
              </button>
            </div>
          ) : null}
          {detailsStep === 1 ? (
            <ListingSetupDocuments
              businessCardPreview={businessCardPreview}
              flyers={flyers}
              parsingUpload={parsingUpload}
              cardState={cardState}
              cardError={cardError}
              onRetryCard={retryBusinessCard}
              onRemoveCard={removeBusinessCard}
              onBusinessCard={(file) => {
                setBusinessCardFile(file);
                setBusinessCardPreview(URL.createObjectURL(file));
                setSetupError('');
                parseBusinessCard(file);
              }}
              onRemoveFlyer={(id) => setFlyers((previous) => previous.filter((flyer) => flyer.id !== id))}
              onFlyers={(files) => {
                const additions = files.map((file) => ({
                  id: genToken(),
                  file,
                  preview: URL.createObjectURL(file),
                  url: null,
                }));
                setFlyers((previous) => [...previous, ...additions]);
                additions.forEach((flyer) =>
                  parseFlyer(flyer.file).then((url) => {
                    if (url) {
                      setFlyers((previous) =>
                        previous.map((item) => (item.id === flyer.id ? { ...item, url } : item)),
                      );
                    }
                  }),
                );
              }}
            />
          ) : (
            <>
              <ListingSetupPropertyFields
                form={form}
                set={set}
                thumbnailPreview={thumbnailPreview}
                coverPhotoError={coverPhotoError}
                handleCoverPhotoError={handleCoverPhotoError}
                handleThumbnailChange={handleThumbnailChange}
                validAgentPhoto={Boolean(form.realtor_photo_url && isValidImageUrl(form.realtor_photo_url))}
                parsedPhotos={parsedPhotos}
                addManualPhotos={addManualPhotos}
                removePhoto={removePhoto}
                updatePhotoRoom={updatePhotoRoom}
                updatePhotoCustomLabel={updatePhotoCustomLabel}
                setPhotoAsCover={setPhotoAsCover}
                photoImportNotice={photoImportNotice}
                propertyRecordsEnabled={!isEdit}
              />
              <details className="rounded-3xl border border-black/[0.06] bg-[#F5F5F7] open:bg-[#F5F5F7]">
                <summary className="cursor-pointer list-none px-4 py-3 text-[14px] font-semibold text-slate-800 marker:content-none [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center justify-between gap-2">
                    <span>Have a listing link? Import details</span>
                    <span className="text-[12px] font-medium text-slate-500">Optional</span>
                  </span>
                </summary>
                <div className="border-t border-black/[0.06] px-1 pb-1">
                  <ListingSetupLink
                    compact
                    listingUrl={listingUrl}
                    parsing={parsing}
                    parsed={parsed}
                    parsePhase={parsePhase}
                    listedDate={listingMeta.listed_date}
                    onChange={(value) => {
                      setListingUrl(value);
                      setParsed(false);
                      advanceAfterParseRef.current = null;
                      setPhotoImportNotice(null);
                      setSetupError('');
                    }}
                    onParse={parseListingUrl}
                    onMockup={parseListingUrl}
                  />
                </div>
              </details>
            </>
          )}
          {setupError && (
            <p role="alert" className="rounded-2xl bg-rose-50 px-3.5 py-3 text-[13px] font-medium text-rose-700 border border-rose-100">
              {setupError}
            </p>
          )}
          {!setupError && detailsStep === 1 && !businessCardPreview && !parsingUpload && cardState !== 'upload_failed' ? (
            <p role="status" className="px-1 text-[13px] leading-snug text-slate-500" data-testid="step1-hint">
              Continue unlocks once your business card is added.
            </p>
          ) : null}
          {!setupError && detailsStep === 2 && missingPropertyHints.filter((h) => h !== 'business card').length > 0 ? (
            <p className="rounded-2xl bg-amber-50 px-3.5 py-3 text-[13px] font-medium text-amber-800 border border-amber-100">
              Add {missingPropertyHints.filter((h) => h !== 'business card').join(' and ')} to continue.
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-black/[0.06] bg-[#F5F5F7]/90 px-4 py-3 sm:px-5 sm:py-3.5">
          <button
            type="button"
            disabled={parsing || parsingUpload}
            onClick={() => {
              if (detailsStep === 1) onClose();
              else {
                setDetailsStep(1);
                setSetupError('');
              }
            }}
            className="min-h-12 rounded-full px-5 text-[15px] font-semibold text-slate-600 hover:text-slate-800 disabled:opacity-50"
          >
            {detailsStep === 1 ? 'Cancel' : 'Back'}
          </button>
          <button
            type="button"
            disabled={parsing || parsingUpload || (detailsStep === 1 ? cardStepBlocked({ preview: businessCardPreview, state: cardState }) : !propertyInfoReady)}
            onClick={() => {
              setSetupError('');
              if (detailsStep === 1) setDetailsStep(2);
              else enterSpatialPhase();
            }}
            className="min-h-12 rounded-full bg-slate-900 px-6 text-[15px] font-bold text-white shadow-sm disabled:opacity-40 hover:bg-black transition-colors"
          >
            {detailsStep === 1 ? 'Continue' : 'Continue to 3D'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}