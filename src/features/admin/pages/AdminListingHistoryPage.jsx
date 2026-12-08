import { useEffect, useMemo, useState } from 'react';
import { Archive, Play, Loader2 } from 'lucide-react';
import {
  AdminErrorState,
  AdminExportButton,
  AdminPageHeader,
  AdminSearchInput,
  AdminUpdatedAt,
} from '@/features/admin/components/AdminPrimitives';
import { filterRows } from '@/lib/adminTableOps';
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
  const [search, setSearch] = useState('');
  const [updatedAt, setUpdatedAt] = useState(0);

  const load = () => {
    setLoading(true);
    setError('');
    withTimeout(
      fetchListingHistoryAdmin({ realtorId: 'all', includeArchived }).then(filterAdminRecords),
      LOAD_TIMEOUT_MS,
    )
      .then((list) => { setRows(list); setUpdatedAt(Date.now()); })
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

  const shownRows = useMemo(
    () => filterRows(rows, search, (r) => `${r.url || ''} ${r.url_type || ''} ${r.source || ''} ${r.status || ''} ${r.created_by || ''} ${r.address || ''}`),
    [rows, search],
  );
  const exportColumns = [
    { label: 'URL', key: 'url' },
    { label: 'Type', key: 'url_type' },
    { label: 'Source', key: 'source' },
    { label: 'Status', key: 'status' },
    { label: 'Created by', key: 'created_by' },
    { label: 'Last seen', get: (r) => { const v = r.last_seen_at || r.updated_date || r.created_date; return v && !Number.isNaN(new Date(v).getTime()) ? new Date(v) : ''; } },
    { label: 'Listing ID', key: 'showcase_id' },
  ];

  const activeCount = rows.filter((r) => r.status === 'active').length;
  const orphanedCount = rows.filter((r) => r.status === 'orphaned').length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="URL history"
        description="Every saved property URL and share link. Mock-ups and test records are left out."
        actions={(
          <>
            <AdminUpdatedAt updatedAt={updatedAt} onRefresh={load} refreshing={loading} />
            <AdminExportButton name="url-history" columns={exportColumns} rows={shownRows} />
            <label className="adm-btn adm-press cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="h-4 w-4 rounded border-ds-border accent-[#0F172A]"
              />
              <Archive className="h-4 w-4 text-ds-text-2" aria-hidden /> Show archived
            </label>
            <button
              type="button"
              onClick={runMigration}
              disabled={migrating}
              title="One-time backfill from existing listings — does not run automatically"
              className="adm-btn adm-press"
            >
              {migrating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              Backfill history
            </button>
          </>
        )}
      />

      {/* Daisy: on error, show ONE honest error card — not "0 / 0 / 0" counts plus an empty-state that says nothing exists. */}
      {error && !loading ? (
        <AdminErrorState title={error.replace(/\.$/, '')} body="Your saved URLs are safe. Check your connection and try again." onRetry={load} />
      ) : (
        <>
          <dl className="adm-reveal grid grid-cols-3 divide-x divide-ds-divider overflow-hidden rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1">
            {[
              { label: 'Active', value: activeCount, hint: 'Linked to a live listing', tone: 'text-ds-text-1' },
              { label: 'Orphaned', value: orphanedCount, hint: 'Listing was deleted', tone: orphanedCount > 0 ? 'text-[#B45309]' : 'text-ds-text-1' },
              { label: 'Total', value: rows.length, hint: includeArchived ? 'Including archived' : 'Archived hidden', tone: 'text-ds-text-1' },
            ].map((k) => (
              <div key={k.label} className="p-4 sm:px-6">
                <dt className="text-[12px] font-medium text-ds-text-2">{k.label}</dt>
                <dd className={`num mt-1 text-[20px] font-bold leading-7 ${k.tone}`}>{loading ? <span className="ds-skel inline-block h-5 w-8 align-middle" /> : k.value}</dd>
                <p className="mt-0.5 text-[12px] text-ds-text-3">{k.hint}</p>
              </div>
            ))}
          </dl>
          <div className="flex">
            <AdminSearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search URL, type, source, realtor…"
              label="Search URL history"
              className="max-w-md"
            />
          </div>
          {search && !loading && shownRows.length === 0 ? (
            <p role="status" className="rounded-[12px] border border-dashed border-[#CBD5E1] bg-ds-surface px-4 py-8 text-center text-[14px] text-ds-text-2">
              No saved URLs match “{search}”.
            </p>
          ) : (
            <ListingHistoryTable rows={shownRows} showRealtor loading={loading} />
          )}
        </>
      )}
    </div>
  );
}
