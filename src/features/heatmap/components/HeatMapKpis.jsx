const KPI_META = [
  { key: 'total_buyers', label: 'Total Buyers' },
  { key: 'active_realtors', label: 'Active Realtors' },
  { key: 'listings', label: 'Listings' },
  { key: 'visits', label: 'Visits' },
  { key: 'ai_intent', label: 'AI Intent' },
  { key: 'showing_requests', label: 'Showing Requests' },
  { key: 'conversion_rate', label: 'Conversion Rate', suffix: '%' },
];

export default function HeatMapKpis({ kpis = {}, loading = false }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="h-20 rounded-xl bg-card border border-border/50 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
      {KPI_META.map((item) => (
        <div key={item.key} className="rounded-xl border border-border/60 bg-card px-3 py-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{item.label}</p>
          <p className="text-xl font-bold mt-1 tabular-nums text-foreground">
            {item.key === 'ai_intent' ? kpis[item.key] : Number(kpis[item.key] || 0).toLocaleString()}
            {item.suffix || ''}
          </p>
        </div>
      ))}
    </div>
  );
}
