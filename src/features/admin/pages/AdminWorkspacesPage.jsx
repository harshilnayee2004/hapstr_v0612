import { Layers } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminWorkspaces } from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSkeletonRows,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '—';
  }
}

export default function AdminWorkspacesPage() {
  const { data: workspaces = [], isLoading, isError, refetch } = useAdminWorkspaces();
  const { isProduction } = useAdminDashboardMode();

  return (
    <div>
      <AdminPageHeader
        title="Workspaces"
        description={
          isProduction
            ? `${workspaces.length ? `${workspaces.length} ${workspaces.length === 1 ? 'workspace' : 'workspaces'} · ` : ''}Collaboration spaces built from listings and buyer activity.`
            : 'Demo collaboration spaces for walkthroughs — pins, comments, and AI ideas.'
        }
      />
      {isError ? <AdminErrorState title="Couldn't load workspaces" onRetry={() => refetch()} /> : (
      <AdminTableShell>
        <div className="md:hidden divide-y divide-ds-divider" data-testid="admin-workspaces-cards">
          {isLoading && [0, 1, 2].map((i) => <div key={i} className="p-4"><div className="ds-skel h-4 w-2/3" /><div className="ds-skel mt-2 h-3 w-1/2" /></div>)}
          {!isLoading && workspaces.length === 0 && (
            <div className="p-4"><AdminEmptyState icon={Layers} title="No workspaces yet" compact /></div>
          )}
          {workspaces.map((ws) => (
            <div key={ws.id} className="p-4">
              <p className="text-[16px] font-semibold text-ds-text-1 break-words">{ws.name}</p>
              <p className="mt-1 text-[12px] text-ds-text-3 break-all">{ws.owner} · {formatDate(ws.createdAt)}</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[['Members', ws.members], ['Properties', ws.propertyCount], ['Comments', ws.comments]].map(([k, v]) => (
                  <div key={k} className="rounded-[8px] bg-[#F8FAFC] px-2 py-2">
                    <dd className="num text-[16px] font-semibold text-ds-text-1">{v}</dd>
                    <dt className="text-[12px] text-ds-text-2">{k}</dt>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-[12px] text-ds-text-2 num">{ws.pins} pins · {ws.files} files · {ws.aiIdeas} AI ideas</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="adm-btn adm-btn-sm adm-press"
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
                  className="adm-btn adm-btn-sm adm-press border-transparent"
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
          <thead>
            <tr>
              <th className="text-left px-4 py-3">Workspace</th>
              <th className="text-left px-4 py-3">Owner</th>
              <th className="text-left px-4 py-3">Created</th>
              <th className="text-right px-2 py-3">Members</th>
              <th className="text-right px-2 py-3">Properties</th>
              <th className="text-right px-2 py-3">Pins</th>
              <th className="text-right px-2 py-3">Comments</th>
              <th className="text-right px-2 py-3">Files</th>
              <th className="text-right px-2 py-3">AI ideas</th>
              <th className="text-right px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && <AdminSkeletonRows rows={5} cols={10} />}
            {!isLoading && workspaces.length === 0 && (
              <tr>
                <td colSpan={10} className="p-6">
                  <AdminEmptyState
                    icon={Layers}
                    title="No workspaces yet"
                    description="A workspace appears when a realtor shares a listing and buyers start collaborating." 
                  />
                </td>
              </tr>
            )}
            {workspaces.map((ws) => (
              <tr key={ws.id}>
                <td className="px-4 py-3 min-w-[180px] font-semibold text-ds-text-1">{ws.name}</td>
                <td className="px-4 py-3 max-w-[200px] truncate text-[12px] text-ds-text-2" title={ws.owner}>{ws.owner}</td>
                <td className="px-4 py-3 whitespace-nowrap text-[12px] text-ds-text-2 tabular-nums">{formatDate(ws.createdAt)}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.members}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.propertyCount}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.pins}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.comments}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.files}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.aiIdeas}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                    <button
                      type="button"
                      className="adm-btn adm-btn-sm adm-press"
                      onClick={() => toast({
                        title: 'Open read-only',
                        description: isProduction
                          ? 'Workspace preview will open once linked to live collaboration data.'
                          : 'Demo workspace preview stubbed for walkthroughs.',
                      })}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-sm adm-press border-transparent"
                      onClick={() => toast({
                        title: 'Mark as internal',
                        description: 'Add the owner email or Account ID under Settings → Internal accounts.',
                      })}
                    >
                      Mark internal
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
