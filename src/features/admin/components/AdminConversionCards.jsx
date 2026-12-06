import { AdminKpiCard } from '@/features/admin/components/AdminPrimitives';

export default function AdminConversionCards({ people, data, isPending, isAllTime }) {
  const { visitors, buyers, realtors, signedUpUsers } = people || {};
  const listingWorkspaces = Number.isFinite(data?.listings) ? data.listings : data?.workspaces;
  const count = (n) => Number.isFinite(n) ? n.toLocaleString() : 'N/A';
  const rate = (n) => visitors > 0 && Number.isFinite(n) ? `${(100 * n / visitors).toFixed(1)}%` : null;
  const outcome = (label, n) => `${count(visitors)} visitors → ${count(n)} ${label}`;
  const cards = [
    ['1. Signup conversion', rate(signedUpUsers), `${outcome('signups', signedUpUsers)} (${count(buyers)} buyers / ${count(realtors)} realtors)`],
    ['2. Folder creation conversion', rate(data?.folders), outcome('tour folders created', data?.folders)],
    // Each listing is its workspace; prefer the internal-excluded listing count when available.
    ['3. Workspace creation conversion', rate(listingWorkspaces), outcome('listing workspaces created', listingWorkspaces)],
  ];

  return (
    <section aria-label="Conversions" className="shrink-0 space-y-2">
      <h2 className="text-sm font-semibold text-foreground">Conversions</h2>
      <div aria-live="polite" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {cards.map(([label, value, sub], i) => {
          const loading = isPending && (!isAllTime || i > 0);
          return <AdminKpiCard key={label} label={label} tone="success"
            value={loading ? 'Loading…' : (value ?? 'N/A')}
            sub={loading ? 'Loading totals…' : sub} compact />;
        })}
      </div>
      <p className="text-[11px] text-slate-500">
        Based on recorded totals, not matched visitor journeys. Creation rates are per 100 visitors and can exceed 100.
      </p>
    </section>
  );
}