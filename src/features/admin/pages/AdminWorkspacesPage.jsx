import { Link } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminWorkspaces } from '@/features/admin/hooks/useAdminData';
import { useAdminTable } from '@/features/admin/hooks/useAdminTable';
import { formatShortDate } from '@/lib/adminUpdatedAt';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminExportButton,
  AdminPageHeader,
  AdminSearchInput,
  AdminSkeletonRows,
  AdminSortHeader,
  AdminTablePagination,
  AdminTableShell,
  AdminUpdatedAt,
} from '@/features/admin/components/AdminPrimitives';

const EXPORT_COLUMNS = [
  { label: 'Workspace', key: 'name' },
  { label: 'Owner', key: 'owner' },
  { label: 'Created', get: (w) => (w.createdAt ? new Date(w.createdAt) : '') },
  { label: 'Members', key: 'members' },
  { label: 'Properties', key: 'propertyCount' },
  { label: 'Pins', key: 'pins' },
  { label: 'Comments', key: 'comments' },
  { label: 'Files', key: 'files' },
  { label: 'AI ideas', key: 'aiIdeas' },
];

const searchText = (w) => `${w.name || ''} ${w.owner || ''}`;

export default function AdminWorkspacesPage() {
  const { data: workspaces = [], isLoading, isError, refetch, dataUpdatedAt, isFetching } = useAdminWorkspaces();
  const { isProduction } = useAdminDashboardMode();
  const table = useAdminTable(workspaces, {
    pageSize: 8,
    defaultSortKey: 'createdAt',
    defaultSortDir: 'desc',
    getSearchText: searchText,
  });

  const openStub = () => toast({
    title: 'Open read-only',
    description: 'Demo workspace preview stubbed for walkthroughs.',
  });
  const sortHead = (label, key, align = 'left', pad = 'px-4') => (
    <th className={`text-${align} ${pad} py-3`}>
      <AdminSortHeader label={label} sortKey={key} activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
    </th>
  );
  const emptyTitle = table.search ? 'No workspaces match that search' : 'No workspaces yet';

  return (
    <div>
      <AdminPageHeader
        title="Workspaces"
        description={
          isProduction
            ? `${workspaces.length ? `${workspaces.length} ${workspaces.length === 1 ? 'workspace' : 'workspaces'} · ` : ''}Collaboration spaces built from listings and buyer activity.`
            : 'Demo collaboration spaces for walkthroughs — pins, comments, and AI ideas.'
        }
        actions={(
          <div className="flex flex-wrap items-center gap-3">
            <AdminUpdatedAt updatedAt={dataUpdatedAt} onRefresh={() => refetch()} refreshing={isFetching} />
            <AdminExportButton name="workspaces" columns={EXPORT_COLUMNS} rows={table.viewRows} />
          </div>
        )}
      />
      {isError ? <AdminErrorState title="Couldn't load workspaces" onRetry={() => refetch()} /> : (
      <AdminTableShell
        toolbar={(
          <AdminSearchInput
            value={table.search}
            onChange={table.setSearch}
            placeholder="Search workspace or owner…"
            label="Search workspaces"
            className="max-w-md"
          />
        )}
      >
        <div className="md:hidden divide-y divide-ds-divider" data-testid="admin-workspaces-cards">
          {isLoading && [0, 1, 2].map((i) => <div key={i} className="p-4"><div className="ds-skel h-4 w-2/3" /><div className="ds-skel mt-2 h-3 w-1/2" /></div>)}
          {!isLoading && table.pageRows.length === 0 && (
            <div className="p-4"><AdminEmptyState icon={Layers} title={emptyTitle} compact /></div>
          )}
          {table.pageRows.map((ws) => (
            <div key={ws.id} className="p-4">
              <p className="text-[16px] font-semibold text-ds-text-1 break-words">{ws.name}</p>
              <p className="mt-1 text-[12px] text-ds-text-2 break-all">{ws.owner} · {formatShortDate(ws.createdAt)}</p>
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
                {!isProduction && (
                  <button type="button" className="adm-btn adm-btn-sm adm-press" onClick={openStub}>Open read-only</button>
                )}
                <Link to="/admin/settings/internal" className="adm-btn adm-btn-sm adm-press border-transparent">
                  Mark as internal
                </Link>
              </div>
            </div>
          ))}
        </div>
        <table className="hidden md:table w-full text-sm">
          <thead>
            <tr>
              {sortHead('Workspace', 'name')}
              {sortHead('Owner', 'owner')}
              {sortHead('Created', 'createdAt')}
              {sortHead('Members', 'members', 'right', 'px-2')}
              {sortHead('Properties', 'propertyCount', 'right', 'px-2')}
              {sortHead('Pins', 'pins', 'right', 'px-2')}
              {sortHead('Comments', 'comments', 'right', 'px-2')}
              {sortHead('Files', 'files', 'right', 'px-2')}
              {sortHead('AI ideas', 'aiIdeas', 'right', 'px-2')}
              <th className="text-right px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && <AdminSkeletonRows rows={5} cols={10} />}
            {!isLoading && table.pageRows.length === 0 && (
              <tr>
                <td colSpan={10} className="p-6">
                  <AdminEmptyState
                    icon={Layers}
                    title={emptyTitle}
                    description={table.search ? 'Try a workspace name or an owner email.' : 'A workspace appears when a realtor shares a listing and buyers start collaborating.'}
                  />
                </td>
              </tr>
            )}
            {table.pageRows.map((ws) => (
              <tr key={ws.id}>
                <td className="px-4 py-3 min-w-[180px] font-semibold text-ds-text-1">{ws.name}</td>
                <td className="px-4 py-3 max-w-[200px] truncate text-[12px] text-ds-text-2" title={ws.owner}>{ws.owner}</td>
                <td className="px-4 py-3 whitespace-nowrap text-[12px] text-ds-text-2 tabular-nums">{formatShortDate(ws.createdAt)}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.members}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.propertyCount}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.pins}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.comments}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.files}</td>
                <td className="px-2 py-3 text-right tabular-nums">{ws.aiIdeas}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                    {!isProduction && (
                      <button type="button" className="adm-btn adm-btn-sm adm-press" onClick={openStub}>Open</button>
                    )}
                    <Link to="/admin/settings/internal" className="adm-btn adm-btn-sm adm-press border-transparent">
                      Mark internal
                    </Link>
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
