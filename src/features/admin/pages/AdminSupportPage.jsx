import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminTickets } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

export default function AdminSupportPage() {
  const { data: tickets = [], isLoading } = useAdminTickets();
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
        description={
          isProduction
            ? 'Production — no mock tickets. Ask AI user messages live under Feedback in the admin nav.'
            : 'Demo support tickets for walkthroughs. Ask AI messages also live under Feedback.'
        }
      />
      <AdminTableShell
        toolbar={(
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm">
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="assigned">Assigned</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        )}
      >
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">Ticket</th>
              <th className="text-left px-4 py-3">Type</th>
              <th className="text-left px-4 py-3">User</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Created</th>
              <th className="text-left px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6">
                  <AdminEmptyState
                    title={isProduction ? 'No live tickets yet' : 'No tickets'}
                    description={
                      isProduction
                        ? 'Mock demo tickets are hidden. Use Feedback for Ask AI messages.'
                        : undefined
                    }
                  />
                </td>
              </tr>
            )}
            {filtered.map((ticket) => (
              <tr key={ticket.id} className="hover:bg-secondary/20">
                <td className="px-4 py-3 font-medium">{ticket.title}</td>
                <td className="px-4 py-3 capitalize">{ticket.type}</td>
                <td className="px-4 py-3">{ticket.user}</td>
                <td className="px-4 py-3"><AdminStatusBadge status={ticket.status} /></td>
                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                  {format(new Date(ticket.createdAt), 'MMM d, h:mm a')}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-primary"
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
                      className="text-[11px] font-semibold text-emerald-400"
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
    </div>
  );
}
