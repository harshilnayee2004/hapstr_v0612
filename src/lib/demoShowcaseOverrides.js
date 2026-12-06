import { DEMO_SHOWCASES } from '@/data/demoBuyerIntelligence';
import { isHostedModelUrl, isTemporaryModelUrl } from '@/lib/modelStorage';

export const DEMO_SHOWCASES_QUERY_KEY = ['demo-showcases'];

const STORAGE_KEY = 'hapstr-demo-showcase-overrides-v2';

const overrides = new Map();
const addedShowcases = [];
let hydrated = false;

function sanitizePatch(patch) {
  if (!patch || typeof patch !== 'object') return patch;
  const next = { ...patch };
  if (isTemporaryModelUrl(next.model_url)) {
    delete next.model_url;
    delete next.model_type;
  }
  if (typeof next.thumbnail_url === 'string' && next.thumbnail_url.startsWith('blob:')) {
    delete next.thumbnail_url;
  }
  return next;
}

function hydrateFromStorage() {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    Object.entries(parsed.overrides || {}).forEach(([id, patch]) => {
      overrides.set(id, sanitizePatch({ ...patch, id }));
    });
    (parsed.added || []).forEach((showcase) => {
      addedShowcases.push(sanitizePatch(showcase));
    });
  } catch {
    // ignore corrupt storage
  }
}

function persistToStorage() {
  try {
    const payload = {
      overrides: Object.fromEntries(
        [...overrides.entries()].map(([id, patch]) => [id, sanitizePatch(patch)]),
      ),
      added: addedShowcases.map((showcase) => sanitizePatch(showcase)),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // quota / private mode
  }
}

/** Hard-wired apartment floor-plan model. Surfaced on every demo listing so
 *  demos always render a real 3D model. Production DB listings are left clean
 *  — users upload their own models there. Persisted demo overrides (an admin's
 *  own upload) still win over this default. */
const DEMO_DEFAULT_MODEL_URL =
  'https://media.base44.com/files/public/6a1d108cdafa3260a424898e/37b639eb8_apartment-floor-plan.zip';
const DEMO_DEFAULT_MODEL_TYPE = 'zip';

function applyDemoDefaultModel(entry) {
  if (!entry) return entry;
  if (isHostedModelUrl(entry.model_url)) return entry;
  return { ...entry, model_url: DEMO_DEFAULT_MODEL_URL, model_type: DEMO_DEFAULT_MODEL_TYPE };
}

/** Merge static demo fixtures with persisted + in-session edits. */
export function getDemoShowcases() {
  hydrateFromStorage();
  const merged = DEMO_SHOWCASES.map((showcase) => {
    const override = overrides.get(showcase.id) || {};
    return applyDemoDefaultModel({ ...showcase, ...override });
  });
  return [...merged, ...addedShowcases.map(applyDemoDefaultModel)];
}

export function findDemoShowcaseByToken(token) {
  if (!token) return null;
  return getDemoShowcases().find((s) => s.share_token === token) || null;
}

export function updateDemoShowcase(id, patch) {
  hydrateFromStorage();
  overrides.set(id, sanitizePatch({ ...(overrides.get(id) || {}), ...patch, id }));
  persistToStorage();
}

export function addDemoShowcase(showcase) {
  hydrateFromStorage();
  addedShowcases.push(sanitizePatch({
    status: 'active',
    view_count: 0,
    created_date: new Date().toISOString(),
    updated_date: new Date().toISOString(),
    ...showcase,
  }));
  persistToStorage();
}

export function isDemoShowcaseId(id) {
  return typeof id === 'string' && id.startsWith('demo-showcase');
}

export function showcaseHasPersistedModel(showcase) {
  return isHostedModelUrl(showcase?.model_url);
}