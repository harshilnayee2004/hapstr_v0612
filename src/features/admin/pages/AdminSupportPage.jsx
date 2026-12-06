import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { LifeBuoy } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminTickets } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSkeletonRows,
  AdminStatusBadge,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminSupportPage() {
  const { data: tickets = [], isLoading, isError, refetch } = useAdminTickets();
  const { isProduction } = useAdminDashboardMode();
  const [status, setStatus] = useState('all');

  const filtered = useMemo(
    () => tickets.filter((t) => status === 'all' || t.status === status),
    [tickets, status],
  );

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
      />
      {isError ? (
        <AdminErrorState title="Couldn't load tickets" onRetry={() => refetch()} />
      ) : (
        <AdminTableShell
          toolbar={(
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
          )}
        >
          <table className="w-full">
            <thead>
              <tr>
                <th className="px-4 text-left">Ticket</th>
                <th className="px-4 text-left">Type</th>
                <th className="px-4 text-left">User</th>
                <th className="px-4 text-left">Status</th>
                <th className="px-4 text-left">Created</th>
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
                      title={status === 'all' ? 'No tickets yet' : `No ${status} tickets`}
                      description={status === 'all' ? (isProduction ? 'New support tickets will land here.' : undefined) : 'Try another status.'}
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
                    {format(new Date(ticket.createdAt), 'MMM d, h:mm a')}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        className="adm-btn adm-btn-sm adm-press"
                        onClick={() => toast({
                          title: 'Assigned',
                          description: isProduction
                            ? 'Ticket assignment will persist once a live support queue is connected.'
                            : 'Ticket assigned to you (demo).',
                        })}
                      >
                        Assign
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn-sm adm-press"
                        onClick={() => toast({
                          title: 'Resolved',
                          description: isProduction
                            ? 'Resolve will persist once a live support queue is connected.'
                            : 'Ticket marked resolved (demo).',
                        })}
                      >
                        Resolve
                      </button>
                    </div>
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
