import { useEffect, useState } from 'react';
import { History, Archive } from 'lucide-react';
import { fetchListingHistory } from '@/lib/listingHistory';
import ListingHistoryTable from '@/components/listingHistory/ListingHistoryTable';

export default function ListingHistory() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [includeArchived, setIncludeArchived] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchListingHistory({ includeArchived })
      .then((data) => { if (!cancelled) setRows(data); })
      .catch(() => { if (!cancelled) setRows([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [includeArchived]);

  const activeCount = rows.filter((r) => r.status === 'active').length;
  const archivedCount = rows.filter((r) => r.status !== 'active').length;

  return (
    <div className="p-5 md:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <History className="w-6 h-6 text-primary" /> Listing link history
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Every property URL and share link you've submitted, kept permanently —
            even after a listing is archived or removed.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="w-4 h-4 rounded border-border accent-primary"
          />
          <Archive className="w-4 h-4" /> Show archived
        </label>
      </div>

      <div className="flex gap-3 text-sm">
        <div className="px-4 py-2 rounded-xl bg-secondary/60 border border-border/60">
          <span className="text-muted-foreground">Active</span>{' '}
          <span className="font-bold text-foreground">{activeCount}</span>
        </div>
        <div className="px-4 py-2 rounded-xl bg-secondary/60 border border-border/60">
          <span className="text-muted-foreground">Archived</span>{' '}
          <span className="font-bold text-foreground">{archivedCount}</span>
        </div>
      </div>

      <ListingHistoryTable rows={rows} loading={loading} />
    </div>
  );
}