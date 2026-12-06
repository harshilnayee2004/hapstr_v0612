import { useAdminDashboardMode, useAdminSystemHealth } from '@/features/admin/hooks/useAdminData';
import {
  AdminKpiCard,
  AdminPageHeader,
  AdminSkeletonCards,
  AdminStatusBadge,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminSystemHealthPage() {
  const { data, isLoading } = useAdminSystemHealth();
  const { isProduction } = useAdminDashboardMode();
  const description = isProduction
    ? 'Production — health shell until live infra telemetry is connected. Demo latency/queue fixtures are hidden.'
    : 'Demo servers, queues, storage, and database status for walkthroughs.';

  if (isLoading || !data) {
    return (
      <div>
        <AdminPageHeader title="System Health" description={description} />
        <AdminSkeletonCards count={6} />
      </div>
    );
  }

  if (data.available === false) return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h1 className="text-xl font-bold">System Health</h1>
      <p className="mt-2 text-sm text-muted-foreground">Infrastructure telemetry is not connected. Health, latency, storage, and error rates are unavailable.</p>
    </div>
  );

  return (
    <div>
      <AdminPageHeader title="System Health" description={description} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <AdminKpiCard label="API latency" value={`${data.apiLatencyMs}ms`} tone="success" />
        <AdminKpiCard label="Queue depth" value={data.queueDepth} />
        <AdminKpiCard label="Background jobs" value={data.backgroundJobs} />
        <AdminKpiCard label="Error rate" value={`${(data.errorRate * 100).toFixed(2)}%`} tone="warning" />
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        {[
          { label: 'Server status', value: data.server },
          { label: 'Webhook status', value: data.webhookStatus },
          { label: 'Database health', value: data.database },
          { label: 'Storage', value: `${data.storageUsedGb} / ${data.storageTotalGb} GB` },
        ].map((row) => (
          <div key={row.label} className="rounded-xl border border-border/60 bg-card px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{row.label}</p>
              <p className="text-sm font-semibold mt-1 capitalize">{row.value}</p>
            </div>
            {typeof row.value === 'string' && ['healthy', 'degraded', 'down'].includes(row.value) && (
              <AdminStatusBadge status={row.value} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}