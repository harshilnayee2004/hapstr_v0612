import { DASHBOARD_PERIODS as periods } from '@/lib/adminDashboardMetrics';

export default function AdminDashboardDuration({ period, onChange, query }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        Duration
        <select value={period} onChange={(event) => onChange(event.target.value)} className="h-9 rounded-md border border-border bg-card px-2 text-sm text-card-foreground">
          {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      {query.isError && (
        <div role="status" className="text-xs text-muted-foreground">
          Couldn’t load duration totals.{' '}
          <button type="button" onClick={() => query.refetch()} disabled={query.isFetching} className="font-semibold underline">
            {query.isFetching ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}
    </div>
  );
}