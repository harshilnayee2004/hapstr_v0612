import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminWorkspaces } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export default function AdminWorkspacesPage() {
  const { data: workspaces = [], isLoading } = useAdminWorkspaces();
  const { isProduction } = useAdminDashboardMode();

  return (
    <div>
      <AdminPageHeader
        title="Workspaces"
        description={
          isProduction
            ? 'Production — collaboration spaces derived from live listings and buyer leads. Demo rooms are hidden.'
            : 'Demo collaboration spaces for walkthroughs — pins, comments, and AI ideas.'
        }
      />
      <AdminTableShell>
        <div className="md:hidden divide-y divide-slate-100" data-testid="admin-workspaces-cards">
          {isLoading && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
          {!isLoading && workspaces.length === 0 && (
            <div className="p-4"><AdminEmptyState title={isProduction ? 'No live workspaces yet' : 'No workspaces yet'} compact /></div>
          )}
          {workspaces.map((ws) => (
            <div key={ws.id} className="p-4">
              <p className="font-medium text-foreground break-words">{ws.name}</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground break-all">{ws.owner} · {formatDate(ws.createdAt)}</p>
              <p className="mt-1 text-[12px] text-muted-foreground tabular-nums">
                {ws.members} members · {ws.propertyCount} properties · {ws.pins} pins · {ws.comments} comments · {ws.files} files · {ws.aiIdeas} AI ideas
              </p>
              <div className="mt-1 flex flex-wrap gap-x-4">
                <button
                  type="button"
                  className="tap44 min-h-[44px] text-[13px] font-semibold text-primary"
                  onClick={() => toast({
                    title: 'Open read-only',
                    description: isProduction
                      ? 'Workspace preview will open once linked to live collaboration data.'
                      : 'Demo workspace preview stubbed for walkthroughs.',
                  })}
                >
                  Open read-only
                </button>
                <button
                  type="button"
                  className="tap44 min-h-[44px] text-[13px] font-semibold text-violet-400"
                  onClick={() => toast({
                    title: 'Mark as internal',
                    description: 'Add the owner email or Account ID under Settings → Internal accounts.',
                  })}
                >
                  Mark as internal
                </button>
              </div>
            </div>
          ))}
        </div>
        <table className="hidden md:table w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Workspace</th>
              <th className="text-left px-4 py-3">Owner</th>
              <th className="text-left px-4 py-3">Members</th>
              <th className="text-left px-4 py-3">Pins</th>
              <th className="text-left px-4 py-3">Comments</th>
              <th className="text-left px-4 py-3">Files</th>
              <th className="text-left px-4 py-3">Properties</th>
              <th className="text-left px-4 py-3">AI ideas</th>
              <th className="text-left px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && <tr><td colSpan={10} className="px-4 py-6 text-muted-foreground">Loading…</td></tr>}
            {!isLoading && workspaces.length === 0 && (
              <tr>
                <td colSpan={10} className="p-6">
                  <AdminEmptyState
                    title={isProduction ? 'No live workspaces yet' : 'No workspaces yet'}
                    description={
                      isProduction
                        ? 'Demo decision rooms are hidden. Workspaces appear when listings and buyer collaboration exist.'
                        : undefined
                    }
                  />
                </td>
              </tr>
            )}
            {workspaces.map((ws) => (
              <tr key={ws.id} className="hover:bg-secondary/20">
                <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                  {formatDate(ws.createdAt)}
                </td>
                <td className="px-4 py-3 font-medium">{ws.name}</td>
                <td className="px-4 py-3">{ws.owner}</td>
                <td className="px-4 py-3 tabular-nums">{ws.members}</td>
                <td className="px-4 py-3 tabular-nums">{ws.pins}</td>
                <td className="px-4 py-3 tabular-nums">{ws.comments}</td>
                <td className="px-4 py-3 tabular-nums">{ws.files}</td>
                <td className="px-4 py-3 tabular-nums">{ws.propertyCount}</td>
                <td className="px-4 py-3 tabular-nums">{ws.aiIdeas}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-primary hover:underline"
                      onClick={() => toast({
                        title: 'Open read-only',
                        description: isProduction
                          ? 'Workspace preview will open once linked to live collaboration data.'
                          : 'Demo workspace preview stubbed for walkthroughs.',
                      })}
                    >
                      Open read-only
                    </button>
                    <button
                      type="button"
                      className="text-[11px] font-semibold text-violet-400 hover:underline"
                      onClick={() => toast({
                        title: 'Mark as internal',
                        description: 'Add the owner email or Account ID under Settings → Internal accounts.',
                      })}
                    >
                      Mark as internal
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
