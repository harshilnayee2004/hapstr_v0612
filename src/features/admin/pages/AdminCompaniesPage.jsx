import { useMemo, useState } from 'react';
import { Building2, Search } from 'lucide-react';
import { useAdminCompanies, useAdminDashboardMode } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSkeletonRows,
  AdminStatusBadge,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminCompaniesPage() {
  const { data: companies = [], isLoading, isError, refetch } = useAdminCompanies();
  const { isProduction } = useAdminDashboardMode();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return companies.filter((c) => !q || `${c.name} ${c.owner} ${c.type}`.toLowerCase().includes(q));
  }, [companies, search]);

  return (
    <div>
      <AdminPageHeader
        title="Companies"
        description={isProduction ? 'Brokerages, derived from live realtor accounts.' : 'Demo brokerages for walkthroughs.'}
      />
      {isError ? (
        <AdminErrorState title="Couldn't load companies" onRetry={() => refetch()} />
      ) : (
        <AdminTableShell
          toolbar={(
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ds-text-3" aria-hidden />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search companies…"
                aria-label="Search companies"
                className="adm-input pl-9"
              />
            </div>
          )}
        >
          <table className="w-full">
            <thead>
              <tr>
                <th className="px-4 text-left">Company</th>
                <th className="px-4 text-left">Type</th>
                <th className="px-4 text-left">Owner</th>
                <th className="px-4 text-right">Members</th>
                <th className="px-4 text-right">Listings</th>
                <th className="px-4 text-left">Subscription</th>
                <th className="px-4 text-left">CRM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ds-divider">
              {isLoading && <AdminSkeletonRows rows={4} cols={7} />}
              {!isLoading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 sm:p-6">
                    <AdminEmptyState
                      compact
                      icon={Building2}
                      title={search ? 'No companies match that search' : 'No companies yet'}
                      description={search ? 'Try a brokerage or owner name.' : 'Brokerages appear when realtors sign up with a company.'}
                    />
                  </td>
                </tr>
              )}
              {filtered.map((company) => (
                <tr key={company.id}>
                  <td className="px-4 py-3 font-semibold text-ds-text-1">{company.name}</td>
                  <td className="px-4 py-3 capitalize text-ds-text-2">{company.type}</td>
                  <td className="px-4 py-3 text-ds-text-1">{company.owner}</td>
                  <td className="num px-4 py-3 text-right">{company.members}</td>
                  <td className="num px-4 py-3 text-right">{company.listings}</td>
                  <td className="px-4 py-3 text-ds-text-2">{company.subscription || '—'}</td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={company.crmConnected ? 'healthy' : 'down'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableShell>
      )}
    </div>
  );
}
