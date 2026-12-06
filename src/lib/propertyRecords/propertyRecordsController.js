/**
 * Debounced lookup state machine behind usePropertyRecordsLookup.
 * Framework-free so its states are unit-tested with fake timers.
 *
 * Status values:
 *  idle         query too short / not an address yet
 *  loading      request in flight
 *  results      matches available
 *  no_match     provider answered with nothing
 *  unavailable  provider off, not configured, down or timed out → manual entry, no UI noise
 *  rate_limited provider asked us to back off; no calls until retryAt
 */
import { parseAddressQuery } from '../../../base44/functions/mlsLookup/resoMapping.js';

/** Provider says "this will not work in this session": stop asking. */
const STICKY_UNAVAILABLE = new Set(['not_configured', 'unsupported', 'auth_required']);
const DEFAULT_RETRY_MS = 30_000;

/** @typedef {{ status: string, query: string, matches: any[], provider: string | null, sample: boolean, retryAt: number | null }} LookupState */

/** @type {LookupState} */
const IDLE = Object.freeze({ status: 'idle', query: '', matches: [], provider: null, sample: false, retryAt: null });

export function isLookupQueryReady(query) {
  return Boolean(parseAddressQuery(query));
}

/**
 * @param {{
 *   search: (req: { address: string, limit?: number }) => Promise<any>,
 *   debounceMs?: number,
 *   limit?: number,
 *   timers?: { setTimeout: typeof setTimeout, clearTimeout: typeof clearTimeout },
 *   now?: () => number,
 * }} opts
 */
export function createPropertyRecordsController({
  search,
  debounceMs = 600,
  limit = 5,
  // Wrapped so the browser's window.setTimeout is never called with `this = timers`
  // (that throws "Illegal invocation" in Chrome; Node doesn't care, so tests missed it).
  timers = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id) },
  now = () => Date.now(),
}) {
  /** @type {LookupState} */
  let state = IDLE;
  let timer = null;
  let seq = 0;
  let disabled = false;
  let disposed = false;
  let dismissedQuery = '';
  const cache = new Map();
  const listeners = new Set();

  const emit = (next) => {
    state = Object.freeze({ ...IDLE, ...next });
    for (const l of listeners) l(state);
  };
  const cancelPending = () => {
    if (timer != null) timers.clearTimeout(timer);
    timer = null;
  };

  const applyResult = (query, result) => {
    const status = result?.status;
    const base = { query, provider: result?.provider ?? null, sample: Boolean(result?.sample) };
    if (status === 'ok' && result.matches?.length) return emit({ ...base, status: 'results', matches: result.matches });
    if (status === 'ok' || status === 'no_match') return emit({ ...base, status: 'no_match' });
    if (status === 'invalid_query') return emit({ ...base, status: 'idle' });
    if (status === 'rate_limited') {
      return emit({ ...base, status: 'rate_limited', retryAt: now() + (result.retryAfterMs || DEFAULT_RETRY_MS) });
    }
    if (STICKY_UNAVAILABLE.has(status)) disabled = true;
    return emit({ ...base, status: 'unavailable', reason: status || 'unavailable' });
  };

  const run = async (query) => {
    const id = ++seq;
    emit({ status: 'loading', query });
    let result;
    try {
      result = await search({ address: query, limit });
    } catch {
      result = { status: 'unavailable' };
    }
    if (disposed || id !== seq) return; // stale response: a newer query won
    if (result?.status === 'ok' || result?.status === 'no_match') {
      cache.set(query.toUpperCase(), result);
      if (cache.size > 30) cache.delete(cache.keys().next().value);
    }
    applyResult(query, result);
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Call on every address change; debounces and skips non-addresses. */
    setQuery(raw) {
      if (disposed) return;
      const query = String(raw || '').trim();
      cancelPending();
      if (disabled) {
        if (state.status !== 'unavailable') emit({ status: 'unavailable', query });
        return;
      }
      if (!isLookupQueryReady(query)) {
        seq += 1; // drop any in-flight answer for the old query
        if (state.status !== 'idle') emit(IDLE);
        return;
      }
      if (query.toUpperCase() === dismissedQuery) {
        if (state.status !== 'idle') emit({ status: 'idle', query });
        return;
      }
      if (query === state.query && state.status !== 'idle') return;
      if (state.status === 'rate_limited' && state.retryAt && now() < state.retryAt) {
        emit({ ...state, query });
        return;
      }
      const cached = cache.get(query.toUpperCase());
      if (cached) {
        seq += 1;
        applyResult(query, cached);
        return;
      }
      seq += 1;
      if (state.status !== 'idle') emit(IDLE);
      timer = timers.setTimeout(() => {
        timer = null;
        run(query);
      }, debounceMs);
    },
    /** Hide current matches (realtor said "not this home") without re-querying. */
    dismiss() {
      dismissedQuery = String(state.query || '').toUpperCase();
      seq += 1;
      cancelPending();
      emit({ status: 'idle', query: state.query });
    },
    /** Cancel pending/in-flight work but stay usable (React StrictMode re-mounts effects). */
    cancel() {
      seq += 1;
      cancelPending();
      if (state.status === 'loading') emit(IDLE);
    },
    dispose() {
      disposed = true;
      cancelPending();
      listeners.clear();
    },
  };
}
