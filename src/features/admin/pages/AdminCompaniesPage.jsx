import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useAdminCompanies, useAdminDashboardMode } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminCompaniesPage() {
  const { data: companies = [], isLoading } = useAdminCompanies();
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
        description={
          isProduction
            ? 'Production — brokerages derived from live realtor accounts. Demo brokerages are hidden.'
            : 'Demo brokerages for walkthroughs.'
        }
      />
      <AdminTableShell
        toolbar={(
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search companies…"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-secondary border border-border text-sm"
            />
          </div>
        )}
      >
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">Company</th>
              <th className="text-left px-4 py-3">Type</th>
              <th className="text-left px-4 py-3">Owner</th>
              <th className="text-left px-4 py-3">Members</th>
              <th className="text-left px-4 py-3">Listings</th>
              <th className="text-left px-4 py-3">Subscription</th>
              <th className="text-left px-4 py-3">CRM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && <tr><td colSpan={7} className="px-4 py-6 text-muted-foreground">Loading…</td></tr>}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6">
                  <AdminEmptyState
                    title={isProduction ? 'No live companies yet' : 'No companies found'}
                    description={isProduction ? 'Pacific Realty and other demo brokerages are hidden in production.' : undefined}
                  />
                </td>
              </tr>
            )}
            {filtered.map((company) => (
              <tr key={company.id} className="hover:bg-secondary/20">
                <td className="px-4 py-3 font-medium">{company.name}</td>
                <td className="px-4 py-3 capitalize">{company.type}</td>
                <td className="px-4 py-3">{company.owner}</td>
                <td className="px-4 py-3 tabular-nums">{company.members}</td>
                <td className="px-4 py-3 tabular-nums">{company.listings}</td>
                <td className="px-4 py-3">{company.subscription}</td>
                <td className="px-4 py-3">
                  <AdminStatusBadge status={company.crmConnected ? 'healthy' : 'down'} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>
    </div>
  );
}
