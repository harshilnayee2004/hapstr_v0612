import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminFeatureFlags, useToggleFeatureFlag } from '@/features/admin/hooks/useAdminData';
import { AdminEmptyState, AdminPageHeader, AdminSkeletonCards } from '@/features/admin/components/AdminPrimitives';

export default function AdminFeatureFlagsPage() {
  const { data: flags = [], isLoading } = useAdminFeatureFlags();
  const { isProduction } = useAdminDashboardMode();
  const toggle = useToggleFeatureFlag();

  return (
    <div>
      <AdminPageHeader
        title="Feature Flags"
        description={
          isProduction
            ? 'Production — no mock flags. Wire a live flag store to manage capabilities here.'
            : 'Demo flags for walkthroughs. Switch to production to hide mock toggles.'
        }
      />
      {isLoading ? (
        <AdminSkeletonCards count={6} />
      ) : flags.length === 0 ? (
        <AdminEmptyState
          title={isProduction ? 'No live feature flags' : 'No feature flags'}
          description={isProduction ? 'Mock demo flags are hidden in production mode.' : undefined}
        />
      ) : (
        <div className="space-y-2">
          {flags.map((flag) => (
            <div key={flag.id} className="rounded-xl border border-border/60 bg-card px-4 py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{flag.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{flag.description}</p>
              </div>
              <Switch
                checked={flag.enabled}
                onCheckedChange={(enabled) => {
                  toggle.mutate(
                    { id: flag.id, enabled },
                    {
                      onSuccess: () => toast({ title: `${flag.name} ${enabled ? 'enabled' : 'disabled'}` }),
                    },
                  );
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
