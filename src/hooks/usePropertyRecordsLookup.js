import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { base44 } from '@/api/base44Client';
import {
  createPropertyRecordsClient,
  resolveClientMode,
} from '@/lib/propertyRecords/propertyRecordsClient';
import { createPropertyRecordsController } from '@/lib/propertyRecords/propertyRecordsController';

// Dev-only: Vite replaces import.meta.env.DEV with `false` in production builds,
// so this dynamic import (and the "QA Test - Hep" fixtures) is dropped from the bundle.
// @ts-ignore -- Vite injects import.meta.env (jsconfig has no vite/client types)
const loadMock = import.meta.env.DEV
  ? () => import('../../base44/functions/mlsLookup/providers.js').then((m) => m.createMockProvider({ latencyMs: 350 }))
  : null;

let sharedClient = null;
function defaultClient() {
  if (!sharedClient) {
    sharedClient = createPropertyRecordsClient({
      invoke: (name, data) => base44.functions.invoke(name, data),
      loadMock,
      // @ts-ignore -- see above
      mode: resolveClientMode(import.meta.env),
    });
  }
  return sharedClient;
}

/**
 * Debounced property-records lookup for an address string.
 * @param {string} query - street address (optionally with city/state/ZIP)
 * @param {{ enabled?: boolean, client?: { search: Function } }} [opts]
 */
export default function usePropertyRecordsLookup(query, { enabled = true, client } = {}) {
  const controller = useMemo(() => {
    const c = client || defaultClient();
    return createPropertyRecordsController({ search: (req) => c.search(req) });
  }, [client]);

  useEffect(() => () => controller.cancel(), [controller]);
  useEffect(() => {
    controller.setQuery(enabled ? query : '');
  }, [controller, query, enabled]);

  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);
  return { ...state, dismiss: controller.dismiss };
}
