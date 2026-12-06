import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  autofillValues,
  planAutofill,
  recordToFormPatch,
  summarizeRecord,
} from '@/lib/propertyRecords/formAutofill';

/**
 * Inline property-records matches under the Add Home address field.
 * Silent when records are unavailable or not configured (manual entry stays the default).
 */
export default function PropertyRecordsSuggestions({ lookup, form, onApply }) {
  const [pending, setPending] = useState(null); // { record, plan }

  const apply = (record, plan, overwrite) => {
    onApply?.(autofillValues(plan, { overwrite }), record, { sample: lookup.sample });
    setPending(null);
    lookup.dismiss?.();
  };

  const choose = (record) => {
    const plan = planAutofill(form, recordToFormPatch(record));
    if (plan.conflicts.length) setPending({ record, plan });
    else apply(record, plan, false);
  };

  if (pending) {
    const labels = pending.plan.conflicts.map((c) => c.label).join(', ');
    return <div role="dialog" aria-label="Replace existing values" className="mt-2 space-y-2 rounded-lg border border-border bg-secondary/30 p-3 text-xs text-muted-foreground">
      <p>You already entered {labels}. Replace {pending.plan.conflicts.length === 1 ? 'it' : 'them'} with the property record?</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => apply(pending.record, pending.plan, true)} className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground">Replace</button>
        <button type="button" onClick={() => apply(pending.record, pending.plan, false)} className="rounded-md border border-border px-3 py-1.5 font-medium text-foreground">Keep mine</button>
      </div>
    </div>;
  }

  if (lookup.status === 'loading') {
    return <p role="status" className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />Checking property records…</p>;
  }
  if (lookup.status === 'no_match') {
    return <p role="status" className="mt-1.5 text-xs text-muted-foreground">No property record found for this address. Enter the details below.</p>;
  }
  if (lookup.status === 'rate_limited') {
    return <p role="status" className="mt-1.5 text-xs text-muted-foreground">Property records are busy right now. Enter the details below or try again shortly.</p>;
  }
  // Quiet hint for a transient outage (timeout / unavailable); not for "not configured" (manual entry is the default there).
  if (lookup.status === 'unavailable' && (lookup.reason === 'timeout' || lookup.reason === 'unavailable')) {
    return <p role="status" className="mt-1.5 text-xs text-muted-foreground">Property records unavailable right now; enter details manually.</p>;
  }
  if (lookup.status !== 'results' || !lookup.matches?.length) return null;

  return <div className="mt-2 rounded-lg border border-border bg-secondary/30 p-2">
    <div className="flex items-center justify-between px-1 pb-1">
      <p className="text-xs font-medium text-muted-foreground">
        Property records{lookup.sample ? <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase tracking-wide">Sample data</span> : null}
      </p>
      <button type="button" onClick={() => lookup.dismiss?.()} className="text-xs text-muted-foreground hover:text-foreground">Not this home</button>
    </div>
    <ul className="space-y-1">
      {lookup.matches.slice(0, 3).map((record) => <li key={record.id}>
        <button type="button" onClick={() => choose(record)} className="w-full rounded-md px-2 py-1.5 text-left hover:bg-secondary">
          <span className="block truncate text-sm text-foreground">{record.label}</span>
          <span className="block text-xs text-muted-foreground">{summarizeRecord(record) || 'Tap to fill details'}</span>
        </button>
      </li>)}
    </ul>
  </div>;
}
