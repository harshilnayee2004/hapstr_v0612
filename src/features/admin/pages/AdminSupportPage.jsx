import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useAdminTable } from '@/features/admin/hooks/useAdminTable';
import { useAdminDashboardMode, useAdminTickets } from '@/features/admin/hooks/useAdminData';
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

export default function AdminSupportPage() {
  const { data: tickets = [], isLoading, isError, refetch, dataUpdatedAt, isFetching } = useAdminTickets();
  const { isProduction } = useAdminDashboardMode();
  const [status, setStatus] = useState('all');

  const statusFiltered = useMemo(
    () => tickets.filter((t) => status === 'all' || t.status === status),
    [tickets, status],
  );
  const table = useAdminTable(statusFiltered, {
    pageSize: 10,
    defaultSortKey: 'createdAt',
    defaultSortDir: 'desc',
    getSearchText: (t) => `${t.title || ''} ${t.user || ''} ${t.type || ''}`,
  });
  const filtered = table.pageRows;
  const exportColumns = [
    { label: 'Ticket', key: 'title' },
    { label: 'Type', key: 'type' },
    { label: 'User', key: 'user' },
    { label: 'Status', key: 'status' },
    { label: 'Created', get: (t) => (t.createdAt ? new Date(t.createdAt) : '') },
  ];
  const created = (iso) => {
    const t = Date.parse(iso);
    return Number.isFinite(t) ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
  };

  return (
    <div>
      <AdminPageHeader
        title="Support"
        description={(
          <>
            Support tickets from users. Ask AI questions live in{' '}
            <Link to="/admin/feedback" className="adm-link">Feedback</Link>.
          </>
        )}
        actions={(
          <div className="flex flex-wrap items-center gap-3">
            <AdminUpdatedAt updatedAt={dataUpdatedAt} onRefresh={() => refetch()} refreshing={isFetching} />
            <AdminExportButton name="support-tickets" columns={exportColumns} rows={table.viewRows} />
          </div>
        )}
      />
      {isError ? (
        <AdminErrorState title="Couldn't load tickets" onRetry={() => refetch()} />
      ) : (
        <AdminTableShell
          toolbar={(
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <AdminSearchInput
              value={table.search}
              onChange={table.setSearch}
              placeholder="Search ticket, user, type…"
              label="Search tickets"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="adm-input w-auto pr-8"
            >
              <option value="all">All statuses</option>
              <option value="open">Open</option>
              <option value="assigned">Assigned</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            </div>
          )}
        >
          <table className="w-full">
            <thead>
              <tr>
                <th className="px-4 text-left">Ticket</th>
                <th className="px-4 text-left">Type</th>
                <th className="px-4 text-left">User</th>
                <th className="px-4 text-left">Status</th>
                <th className="px-4 text-left">
                  <AdminSortHeader label="Created" sortKey="createdAt" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
                </th>
                <th className="px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ds-divider">
              {isLoading && <AdminSkeletonRows rows={4} cols={6} />}
              {!isLoading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 sm:p-6">
                    <AdminEmptyState
                      compact
                      icon={LifeBuoy}
                      title={table.search ? 'No tickets match that search' : status === 'all' ? 'No tickets yet' : `No ${status} tickets`}
                      description={table.search ? 'Try a ticket title or a user.' : status === 'all' ? (isProduction ? 'New support tickets will land here.' : undefined) : 'Try another status.'}
                    />
                  </td>
                </tr>
              )}
              {filtered.map((ticket) => (
                <tr key={ticket.id}>
                  <td className="px-4 py-3 font-semibold text-ds-text-1">{ticket.title}</td>
                  <td className="px-4 py-3 capitalize text-ds-text-2">{ticket.type}</td>
                  <td className="px-4 py-3 text-ds-text-1">{ticket.user}</td>
                  <td className="px-4 py-3"><AdminStatusBadge status={ticket.status} /></td>
                  <td className="whitespace-nowrap px-4 py-3 text-[12px] text-ds-text-2">
                    {created(ticket.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {isProduction ? (
                        <span tabIndex={0} data-tip="Assigning and resolving tickets is not connected to a live support queue yet" className="hk-tip px-1 text-[12px] text-ds-text-3 underline decoration-dotted decoration-ds-border underline-offset-4">Read only</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="adm-btn adm-btn-sm adm-press"
                            onClick={() => toast({ title: 'Assigned', description: 'Ticket assigned to you (demo).' })}
                          >
                            Assign
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-sm adm-press"
                            onClick={() => toast({ title: 'Resolved', description: 'Ticket marked resolved (demo).' })}
                          >
                            Resolve
                          </button>
                        </>
                      )}
                    </div>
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
