import { useMemo, useState } from 'react';
import { ExternalLink, Home, MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminListings } from '@/features/admin/hooks/useAdminData';
import { useAdminTable } from '@/features/admin/hooks/useAdminTable';
import {
  AdminConfirmButton,
  AdminEmptyState,
  AdminErrorState,
  AdminExportButton,
  AdminPageHeader,
  AdminSearchInput,
  AdminSortHeader,
  AdminStatusBadge,
  AdminTablePagination,
  AdminTableShell,
  AdminUpdatedAt,
} from '@/features/admin/components/AdminPrimitives';

function formatUploaded(iso) {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return '—';
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ListingRowActions({ isProduction, onAction, large = false }) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Listing actions"
            className={`${large ? 'tap44 h-11 w-11' : 'h-8 w-8'} inline-flex items-center justify-center rounded-lg text-[#475569] transition-colors duration-[120ms] hover:bg-[#E2E8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-[11rem] rounded-xl border border-[#E2E8F0] bg-white p-1 text-sm shadow-[0_8px_24px_rgba(15,23,42,0.10)]"
        >
          <DropdownMenuItem className="rounded-lg text-[14px] font-medium" onSelect={() => onAction('Approve listing')}>
            Approve
          </DropdownMenuItem>
          <DropdownMenuItem className="rounded-lg text-[14px] font-medium" onSelect={() => onAction('Hide listing')}>
            Hide
          </DropdownMenuItem>
          <DropdownMenuItem className="rounded-lg text-[14px] font-medium" onSelect={() => onAction('Mark as internal')}>
            Mark as internal
          </DropdownMenuItem>
          <DropdownMenuItem className="rounded-lg text-[14px] font-medium" onSelect={() => onAction('Rebuild AI summary')}>
            Rebuild AI
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-[#E2E8F0]" />
          <DropdownMenuItem
            className="rounded-lg text-[14px] font-medium text-[#B91C1C] focus:text-[#B91C1C]"
            onSelect={(e) => {
              e.preventDefault();
              setDeleteOpen(true);
            }}
          >
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete listing?</AlertDialogTitle>
            <AlertDialogDescription>
              {isProduction
                ? 'This will permanently remove the listing once moderation APIs are connected.'
                : 'This permanently removes the listing from the demo dataset.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                onAction('Delete listing');
                setDeleteOpen(false);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Moderation is not wired to live data, so on live data the menu is replaced by a plain dash. */
function NoRowActions({ large = false }) {
  return (
    <span
      tabIndex={0}
      data-tip="Listing moderation is not connected to live data yet"
      aria-label="No actions available: listing moderation is not connected to live data yet"
      className={`hk-tip ${large ? 'h-11 w-11' : 'h-8 w-8'} items-center justify-center text-ds-text-3`}
    >
      —
    </span>
  );
}

function ListingUrlCell({ url }) {
  if (!url) return <span className="text-muted-foreground">—</span>;
  const short = url.replace(/^https?:\/\//i, '').slice(0, 42);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-[220px] items-center gap-1 text-[12px] font-medium text-primary hover:underline"
      title={url}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="truncate">{short}{url.length > 48 ? '…' : ''}</span>
      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
    </a>
  );
}

export default function AdminListingsPage() {
  const { data: listings = [], isLoading, isError, refetch, dataUpdatedAt, isFetching } = useAdminListings();
  const { isProduction } = useAdminDashboardMode();
  const [source, setSource] = useState('all');

  const sourceFiltered = useMemo(
    () => listings.filter((l) => source === 'all' || l.source === source),
    [listings, source],
  );

  const table = useAdminTable(sourceFiltered, {
    pageSize: 8,
    defaultSortKey: 'createdAt',
    defaultSortDir: 'desc',
    getSearchText: (l) => `${l.address || ''} ${l.owner || ''} ${l.source || ''} ${l.status || ''} ${l.listingUrl || ''}`,
  });

  const exportRows = table.selectedCount > 0
    ? table.viewRows.filter((l) => table.selectedIds.has(l.id))
    : table.viewRows;
  const exportColumns = [
    { label: 'Address', key: 'address' },
    { label: 'Owner', key: 'owner' },
    { label: 'Source', key: 'source' },
    { label: 'Status', key: 'status' },
    { label: 'Created', get: (l) => (l.createdAt ? new Date(l.createdAt) : '') },
    { label: 'Views', key: 'views' },
    { label: 'Shares', key: 'shares' },
    { label: 'Favorites', key: 'favorites' },
    { label: 'AI summary', get: (l) => (l.aiSummaryGenerated ? 'yes' : 'no') },
    { label: 'Listing URL', key: 'listingUrl' },
    { label: 'Sample', get: (l) => (l.isSample ? 'yes' : 'no') },
  ];

  const act = (title) => toast({
    title,
    description: isProduction
      ? 'Action queued — will persist once listing moderation APIs are connected.'
      : 'Demo action queued for walkthroughs.',
  });

  return (
    <div>
      <AdminPageHeader
        title="Listings"
        description={
          isProduction
            ? 'Every published listing on the platform, with views, shares and favourites.'
            : 'Demo inventory synced with the realtor portal — Crystyl Ranch, 55 Water St, and 75 Park Lane South.'
        }
        actions={(
          <div className="flex flex-wrap items-center gap-3">
            <AdminUpdatedAt updatedAt={dataUpdatedAt} onRefresh={() => refetch()} refreshing={isFetching} />
            <AdminExportButton
              name={table.selectedCount > 0 ? 'listings-selected' : 'listings'}
              columns={exportColumns}
              rows={exportRows}
            />
            {table.selectedCount > 0 ? (
              <>
                <span className="text-[12px] font-semibold text-ds-text-2">{table.selectedCount} selected</span>
                <button type="button" className="adm-btn adm-btn-sm adm-press" onClick={table.clearSelection}>Clear</button>
                <AdminConfirmButton
                  label={`Hide ${table.selectedCount} selected`}
                  title="Hide selected listings?"
                  description="Selected listings will be hidden from buyers until approved again."
                  confirmLabel="Hide"
                  className="adm-btn adm-btn-sm adm-btn-danger"
                  disabled={isProduction}
                  disabledReason="Hiding listings is not connected to live data yet."
                  onConfirm={() => {
                    act(`Hidden ${table.selectedCount} listings`);
                    table.clearSelection();
                  }}
                />
              </>
            ) : null}
          </div>
        )}
      />
      {isError ? <AdminErrorState title="Couldn't load listings" onRetry={() => refetch()} /> : (
      <AdminTableShell
        toolbar={(
          <div className="flex flex-col sm:flex-row gap-2">
            <AdminSearchInput
              value={table.search}
              onChange={table.setSearch}
              placeholder="Search address, owner, URL…"
              label="Search listings"
            />
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              aria-label="Filter by source"
              className="adm-input sm:w-auto pr-8"
            >
              <option value="all">All sources</option>
              <option value="mls">MLS</option>
              <option value="zillow">Zillow</option>
              <option value="redfin">Redfin</option>
              <option value="manual">Manual</option>
              <option value="api">API</option>
            </select>
          </div>
        )}
      >
        <div className="md:hidden divide-y divide-ds-divider" data-testid="admin-listings-cards">
          {isLoading && Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-3 p-4"><div className="ds-skel h-12 w-16 rounded-[8px]" /><div className="flex-1"><div className="ds-skel h-4 w-2/3" /><div className="ds-skel mt-2 h-3 w-1/3" /></div></div>
          ))}
          {!isLoading && table.pageRows.length === 0 && (
            <div className="p-4"><AdminEmptyState icon={Home} title="No listings found" description="Try another search or source." compact /></div>
          )}
          {table.pageRows.map((listing) => (
            <div key={listing.id} className="flex items-start gap-3 p-4">
              <input
                type="checkbox"
                className="mt-3 shrink-0"
                checked={table.selectedIds.has(listing.id)}
                onChange={() => table.toggleSelect(listing.id)}
                aria-label={`Select ${listing.address}`}
              />
              {listing.thumbnailUrl ? (
                <img src={listing.thumbnailUrl} alt="" className="w-16 h-12 rounded-[8px] object-cover bg-ds-surface-2 shrink-0" />
              ) : (
                <div className="w-16 h-12 rounded-[8px] bg-ds-surface-2 shrink-0" aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold text-ds-text-1 break-words leading-6">{listing.address}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
                  <AdminStatusBadge status={listing.status} />
                  {listing.isSample && (
                    <span className="px-1.5 py-0.5 rounded text-[12px] font-bold uppercase tracking-wider bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">Sample</span>
                  )}
                  <span className="uppercase font-semibold">{listing.source}</span>
                  <span>{formatUploaded(listing.createdAt)}</span>
                </div>
                <p className="mt-1 text-[12px] text-muted-foreground break-all">{listing.owner}</p>
                <p className="mt-1 text-[12px] text-muted-foreground tabular-nums">
                  {listing.views} views · {listing.shares} shares · {listing.favorites} favorites
                </p>
                {listing.listingUrl ? <div className="mt-1"><ListingUrlCell url={listing.listingUrl} /></div> : null}
              </div>
              {isProduction ? <NoRowActions large /> : <ListingRowActions isProduction={isProduction} onAction={act} large />}
            </div>
          ))}
        </div>
        <table className="hidden md:table w-full text-sm">
          <thead>
            <tr>
              <th className="px-4 py-3 w-10">
                <input
                  type="checkbox"
                  aria-label="Select all on page"
                  checked={table.pageRows.length > 0 && table.pageRows.every((l) => table.selectedIds.has(l.id))}
                  onChange={table.toggleSelectAllPage}
                />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Date" sortKey="createdAt" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Listing" sortKey="address" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Owner" sortKey="owner" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Source" sortKey="source" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Status" sortKey="status" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Views" sortKey="views" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Shares" sortKey="shares" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Favorites" sortKey="favorites" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">AI summary</th>
              <th className="text-left px-4 py-3">URL</th>
              <th className="text-left px-2 py-3 w-14">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && Array.from({ length: 4 }).map((_, i) => (
              <tr key={i}><td colSpan={12} className="px-4 py-4"><div className="ds-skel h-4" style={{ width: `${60 + (i % 3) * 12}%` }} /></td></tr>
            ))}
            {!isLoading && table.pageRows.length === 0 && (
              <tr>
                <td colSpan={12} className="p-6">
                  <AdminEmptyState
                    icon={Home}
                    title="No listings found"
                    description="Listings appear here as soon as a realtor publishes one. Try another search or source." 
                  />
                </td>
              </tr>
            )}
            {table.pageRows.map((listing) => (
              <tr key={listing.id} className="h-14">
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={table.selectedIds.has(listing.id)}
                    onChange={() => table.toggleSelect(listing.id)}
                    aria-label={`Select ${listing.address}`}
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-[12px] text-ds-text-2 tabular-nums">
                  {formatUploaded(listing.createdAt)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {listing.thumbnailUrl ? (
                      <img src={listing.thumbnailUrl} alt="" className="w-12 h-9 rounded-[6px] object-cover bg-ds-surface-2" />
                    ) : (
                      <div className="w-12 h-9 rounded-[6px] bg-ds-surface-2" aria-hidden />
                    )}
                    <span className="font-semibold text-ds-text-1 truncate max-w-[240px]">{listing.address}</span>
                    {listing.isSample && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded text-[12px] font-bold uppercase tracking-wider bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">Sample</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2 break-all">{listing.owner}</td>
                <td className="px-4 py-3 uppercase text-[12px] font-semibold text-muted-foreground">{listing.source}</td>
                <td className="px-4 py-3"><AdminStatusBadge status={listing.status} /></td>
                <td className="px-4 py-3 tabular-nums">{listing.views}</td>
                <td className="px-4 py-3 tabular-nums">{listing.shares}</td>
                <td className="px-4 py-3 tabular-nums">{listing.favorites}</td>
                <td className="px-4 py-3">{listing.aiSummaryGenerated ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3"><ListingUrlCell url={listing.listingUrl} /></td>
                <td className="w-14 px-2 py-0 align-middle">
                  {isProduction ? <NoRowActions /> : <ListingRowActions isProduction={isProduction} onAction={act} />}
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
