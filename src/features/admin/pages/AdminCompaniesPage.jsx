import { Building2 } from 'lucide-react';
import { useAdminCompanies, useAdminDashboardMode } from '@/features/admin/hooks/useAdminData';
import { useAdminTable } from '@/features/admin/hooks/useAdminTable';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminExportButton,
  AdminPageHeader,
  AdminSearchInput,
  AdminSkeletonRows,
  AdminSortHeader,
  AdminStatusBadge,
  AdminTablePagination,
  AdminTableShell,
  AdminUpdatedAt,
} from '@/features/admin/components/AdminPrimitives';

const EXPORT_COLUMNS = [
  { label: 'Company', key: 'name' },
  { label: 'Type', key: 'type' },
  { label: 'Owner', key: 'owner' },
  { label: 'Members', key: 'members' },
  { label: 'Listings', key: 'listings' },
  { label: 'Subscription', key: 'subscription' },
  { label: 'CRM connected', get: (c) => (c.crmConnected ? 'yes' : 'no') },
];

const searchText = (c) => `${c.name || ''} ${c.owner || ''} ${c.type || ''}`;

export default function AdminCompaniesPage() {
  const { data: companies = [], isLoading, isError, refetch, dataUpdatedAt, isFetching } = useAdminCompanies();
  const { isProduction } = useAdminDashboardMode();
  const table = useAdminTable(companies, { pageSize: 10, defaultSortKey: 'listings', defaultSortDir: 'desc', getSearchText: searchText });
  const search = table.search;
  const head = (label, key, align = 'left') => (
    <th className={`px-4 text-${align}`}>
      <AdminSortHeader label={label} sortKey={key} activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
    </th>
  );

  return (
    <div>
      <AdminPageHeader
        title="Companies"
        description={isProduction ? 'Brokerages, derived from live realtor accounts.' : 'Demo brokerages for walkthroughs.'}
        actions={(
          <div className="flex flex-wrap items-center gap-3">
            <AdminUpdatedAt updatedAt={dataUpdatedAt} onRefresh={() => refetch()} refreshing={isFetching} />
            <AdminExportButton name="companies" columns={EXPORT_COLUMNS} rows={table.viewRows} />
          </div>
        )}
      />
      {isError ? (
        <AdminErrorState title="Couldn't load companies" onRetry={() => refetch()} />
      ) : (
        <AdminTableShell
          toolbar={(
            <AdminSearchInput
              value={table.search}
              onChange={table.setSearch}
              placeholder="Search companies…"
              label="Search companies"
              className="max-w-md"
            />
          )}
        >
          <table className="w-full">
            <thead>
              <tr>
                {head('Company', 'name')}
                {head('Type', 'type')}
                {head('Owner', 'owner')}
                {head('Members', 'members', 'right')}
                {head('Listings', 'listings', 'right')}
                <th className="px-4 text-left">Subscription</th>
                <th className="px-4 text-left">CRM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ds-divider">
              {isLoading && <AdminSkeletonRows rows={4} cols={7} />}
              {!isLoading && table.pageRows.length === 0 && (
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
              {table.pageRows.map((company) => (
                <tr key={company.id}>
                  <td className="px-4 py-3 font-semibold text-ds-text-1">{company.name}</td>
                  <td className="px-4 py-3 capitalize text-ds-text-2">{company.type}</td>
                  <td className="px-4 py-3 text-ds-text-1">{company.owner}</td>
                  <td className="num px-4 py-3 text-right">{company.members}</td>
                  <td className="num px-4 py-3 text-right">{company.listings}</td>
                  <td className="px-4 py-3 text-ds-text-2">{company.subscription || '—'}</td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={company.crmConnected ? 'healthy' : 'closed'} label={company.crmConnected ? 'Connected' : 'Not connected'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <AdminTablePagination
            page={table.page}
            pageCount={table.pageCount}
            total={table.total}
            pageSize={table.pageSize}
            onPageChange={table.setPage}
          />
        </AdminTableShell>
      )}
    </div>
  );
}
