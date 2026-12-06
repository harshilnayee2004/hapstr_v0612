import { useEffect, useState } from 'react';
import { History, Archive, Play, Loader2 } from 'lucide-react';
import { fetchListingHistoryAdmin, runListingHistoryMigration } from '@/lib/listingHistory';
import ListingHistoryTable from '@/components/listingHistory/ListingHistoryTable';
import { toast } from '@/components/ui/use-toast';
import filterAdminRecords from '@/features/admin/data/filterAdminRecords';

const LOAD_TIMEOUT_MS = 20_000;

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}

export default function AdminListingHistoryPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const load = () => {
    setLoading(true);
    setError('');
    withTimeout(
      fetchListingHistoryAdmin({ realtorId: 'all', includeArchived }).then(filterAdminRecords),
      LOAD_TIMEOUT_MS,
    )
      .then(setRows)
      .catch((err) => {
        console.warn('[admin] listing history load failed', err);
        setRows([]);
        setError(err?.message === 'timeout'
          ? 'History took too long to load.'
          : 'Couldn\'t load history.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [includeArchived]);

  const runMigration = async () => {
    if (!window.confirm('Backfill URL history from existing listings? This only adds missing rows.')) {
      return;
    }
    setMigrating(true);
    try {
      const res = await runListingHistoryMigration();
      if (res?.ok) {
        toast({
          title: 'Migration complete',
          description: `Created ${res.stats?.history_created || 0} records; ${res.stats?.orphaned || 0} orphaned.`,
        });
        load();
      } else {
        toast({ title: 'Migration failed', description: 'Couldn\'t finish migration. Retry later.', variant: 'destructive' });
        console.warn('[admin] listing history migration failed', res);
      }
    } finally {
      setMigrating(false);
    }
  };

  const activeCount = rows.filter((r) => r.status === 'active').length;
  const orphanedCount = rows.filter((r) => r.status === 'orphaned').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <History className="w-6 h-6 text-primary" /> Listing URL History
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Saved property URLs and share links, excluding known mockups and test records.
            Orphaned rows refer to deleted listings.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="w-4 h-4 rounded border-border accent-primary"
            />
            <Archive className="w-4 h-4" /> Show archived
          </label>
          <button
            type="button"
            onClick={runMigration}
            disabled={migrating}
            title="One-time backfill from existing listings — does not run automatically"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-secondary text-foreground text-sm font-semibold hover:bg-secondary/80 disabled:opacity-50"
          >
            {migrating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Run migration
          </button>
        </div>
      </div>

      <div className="flex gap-3 text-sm">
        <div className="px-4 py-2 rounded-xl bg-secondary/60 border border-border/60">
          <span className="text-muted-foreground">Active</span>{' '}
          <span className="font-bold text-foreground">{activeCount}</span>
        </div>
        <div className="px-4 py-2 rounded-xl bg-secondary/60 border border-border/60">
          <span className="text-muted-foreground">Orphaned</span>{' '}
          <span className="font-bold text-amber-400">{orphanedCount}</span>
        </div>
        <div className="px-4 py-2 rounded-xl bg-secondary/60 border border-border/60">
          <span className="text-muted-foreground">Total</span>{' '}
          <span className="font-bold text-foreground">{rows.length}</span>
        </div>
      </div>

      {error && !loading ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={load} className="text-xs font-semibold text-primary shrink-0">Retry</button>
        </div>
      ) : null}

      <ListingHistoryTable rows={rows} showRealtor loading={loading} />
    </div>
  );
}
