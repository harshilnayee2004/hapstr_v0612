import { Activity } from 'lucide-react';
import { useAdminDashboardMode, useAdminSystemHealth } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiCard,
  AdminPageHeader,
  AdminSkeletonCards,
  AdminStatusBadge,
} from '@/features/admin/components/AdminPrimitives';

const TITLE = 'System health';

export default function AdminSystemHealthPage() {
  const { data, isLoading, isError, refetch } = useAdminSystemHealth();
  const { isProduction } = useAdminDashboardMode();
  const description = isProduction
    ? 'Servers, queues, storage and database status.'
    : 'Demo servers, queues, storage and database status for walkthroughs.';

  if (isError) {
    return (
      <div>
        <AdminPageHeader title={TITLE} description={description} />
        <AdminErrorState title="Couldn't load system health" onRetry={() => refetch()} />
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div>
        <AdminPageHeader title={TITLE} description={description} />
        <AdminSkeletonCards count={4} />
      </div>
    );
  }

  if (data.available === false) return (
    <div>
      <AdminPageHeader title={TITLE} description={description} />
      <AdminEmptyState
        icon={Activity}
        title="Telemetry isn't connected yet"
        description="Health, latency, storage and error rates will show here once infrastructure monitoring is linked."
      />
    </div>
  );

  const errorPct = (data.errorRate || 0) * 100;
  return (
    <div className="space-y-6">
      <AdminPageHeader title={TITLE} description={description} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <AdminKpiCard label="API latency" value={`${data.apiLatencyMs}ms`} />
        <AdminKpiCard label="Queue depth" value={data.queueDepth} />
        <AdminKpiCard label="Background jobs" value={data.backgroundJobs} />
        <AdminKpiCard label="Error rate" value={`${errorPct.toFixed(2)}%`} tone={errorPct >= 1 ? 'warning' : 'default'} />
      </div>

      <div className="adm-reveal overflow-hidden rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1">
        <ul className="divide-y divide-ds-divider">
          {[
            { label: 'Server', value: data.server },
            { label: 'Webhooks', value: data.webhookStatus },
            { label: 'Database', value: data.database },
            { label: 'Storage', value: `${data.storageUsedGb} / ${data.storageTotalGb} GB` },
          ].map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
              <p className="text-[14px] font-medium text-ds-text-1">{row.label}</p>
              {typeof row.value === 'string' && ['healthy', 'degraded', 'down'].includes(row.value) ? (
                <AdminStatusBadge status={row.value} />
              ) : (
                <p className="num text-[14px] text-ds-text-2">{row.value}</p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
