import { formatDistanceToNow } from 'date-fns';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminIntegrations } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminSkeletonCards,
  AdminStatusBadge,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminIntegrationsPage() {
  const { data: integrations = [], isLoading } = useAdminIntegrations();
  const { isProduction } = useAdminDashboardMode();

  return (
    <div>
      <AdminPageHeader
        title="Integrations"
        description={
          isProduction
            ? 'Production — connected services will appear when sync health is wired. Mock connectors are hidden.'
            : 'Demo connectors for walkthroughs.'
        }
      />
      {isLoading ? (
        <AdminSkeletonCards count={8} />
      ) : integrations.length === 0 ? (
        <AdminEmptyState
          title={isProduction ? 'No live integrations yet' : 'No integrations'}
          description={isProduction ? 'Mock MLS/CRM connectors are hidden in production mode.' : undefined}
        />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {integrations.map((item) => (
            <div key={item.id} className="rounded-xl border border-border/60 bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{item.name}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Last sync {item.lastSync ? formatDistanceToNow(new Date(item.lastSync), { addSuffix: true }) : 'never'}
                  </p>
                </div>
                <AdminStatusBadge status={item.status} />
              </div>
              <div className="flex gap-2 mt-4">
                <button
                  type="button"
                  className="text-[11px] font-semibold text-primary hover:underline"
                  onClick={() => toast({ title: `Reconnect ${item.name}`, description: 'Reconnect flow stubbed for API wiring.' })}
                >
                  Reconnect
                </button>
                <button
                  type="button"
                  className="text-[11px] font-semibold text-muted-foreground hover:underline"
                  onClick={() => toast({ title: `${item.name} logs`, description: 'Log drawer will load sync events.' })}
                >
                  Logs
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
