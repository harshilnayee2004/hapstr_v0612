import { formatDistanceToNow } from 'date-fns';
import { Plug } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminIntegrations } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSkeletonCards,
  AdminStatusBadge,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminIntegrationsPage() {
  const { data: integrations = [], isLoading, isError, refetch } = useAdminIntegrations();
  const { isProduction } = useAdminDashboardMode();

  return (
    <div>
      <AdminPageHeader
        title="Integrations"
        description={isProduction ? 'MLS, CRM and other connected services, with sync health.' : 'Demo connectors for walkthroughs.'}
      />
      {isError ? (
        <AdminErrorState title="Couldn't load integrations" onRetry={() => refetch()} />
      ) : isLoading ? (
        <AdminSkeletonCards count={6} />
      ) : integrations.length === 0 ? (
        <AdminEmptyState
          icon={Plug}
          title="No integrations connected yet"
          description={isProduction ? 'Connected MLS and CRM services will show here with their last sync time.' : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {integrations.map((item, i) => (
            <div key={item.id} className="ds-enter ds-lift rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6" style={{ '--ds-i': i }}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold text-ds-text-1">{item.name}</p>
                  <p className="mt-1 text-[12px] text-ds-text-3">
                    Last sync {item.lastSync && Number.isFinite(Date.parse(item.lastSync)) ? formatDistanceToNow(new Date(item.lastSync), { addSuffix: true }) : 'never'}
                  </p>
                </div>
                <AdminStatusBadge status={item.status} />
              </div>
              {!isProduction && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="adm-btn adm-btn-sm adm-press"
                  onClick={() => toast({ title: `Reconnect ${item.name}`, description: 'Reconnect flow stubbed for API wiring.' })}
                >
                  Reconnect
                </button>
                <button
                  type="button"
                  className="adm-btn adm-btn-sm adm-press border-transparent"
                  onClick={() => toast({ title: `${item.name} logs`, description: 'Log drawer will load sync events.' })}
                >
                  View logs
                </button>
              </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
