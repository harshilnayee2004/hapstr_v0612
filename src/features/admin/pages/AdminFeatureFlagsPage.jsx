import { Flag } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminFeatureFlags, useToggleFeatureFlag } from '@/features/admin/hooks/useAdminData';
import { AdminEmptyState, AdminErrorState, AdminPageHeader, AdminSkeletonRows } from '@/features/admin/components/AdminPrimitives';

export default function AdminFeatureFlagsPage() {
  const { data: flags = [], isLoading, isError, refetch } = useAdminFeatureFlags();
  const { isProduction } = useAdminDashboardMode();
  const toggle = useToggleFeatureFlag();

  return (
    <div>
      <AdminPageHeader
        title="Feature flags"
        description={isProduction ? 'Turn platform capabilities on or off.' : 'Demo flags for walkthroughs.'}
      />
      {isError ? (
        <AdminErrorState title="Couldn't load feature flags" onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="overflow-hidden rounded-[12px] border border-ds-border bg-ds-surface">
          <table className="w-full"><tbody><AdminSkeletonRows rows={4} cols={2} /></tbody></table>
        </div>
      ) : flags.length === 0 ? (
        <AdminEmptyState
          icon={Flag}
          title="No feature flags yet"
          description={isProduction ? 'Flags will list here once a live flag store is connected.' : undefined}
        />
      ) : (
        <ul className="adm-reveal divide-y divide-ds-divider overflow-hidden rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1">
          {flags.map((flag) => (
            <li key={flag.id} className="flex items-center justify-between gap-4 px-4 py-4 transition-colors duration-150 hover:bg-[#F8FAFC] sm:px-6">
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-ds-text-1">{flag.name}</p>
                {flag.description ? <p className="mt-1 text-[14px] leading-5 text-ds-text-2">{flag.description}</p> : null}
              </div>
              <Switch
                aria-label={`${flag.name} ${flag.enabled ? 'on' : 'off'}`}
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
