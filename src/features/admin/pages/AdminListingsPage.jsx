import { useMemo, useState } from 'react';
import { ExternalLink, MoreHorizontal, Search } from 'lucide-react';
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
  AdminPageHeader,
  AdminSortHeader,
  AdminStatusBadge,
  AdminTablePagination,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

function formatUploaded(iso) {
  if (!iso) return '—';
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
          <DropdownMenuItem className="rounded-lg text-[13px] font-medium" onSelect={() => onAction('Approve listing')}>
            Approve
          </DropdownMenuItem>
          <DropdownMenuItem className="rounded-lg text-[13px] font-medium" onSelect={() => onAction('Hide listing')}>
            Hide
          </DropdownMenuItem>
          <DropdownMenuItem className="rounded-lg text-[13px] font-medium" onSelect={() => onAction('Mark as internal')}>
            Mark as internal
          </DropdownMenuItem>
          <DropdownMenuItem className="rounded-lg text-[13px] font-medium" onSelect={() => onAction('Rebuild AI summary')}>
            Rebuild AI
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-[#E2E8F0]" />
          <DropdownMenuItem
            className="rounded-lg text-[13px] font-medium text-[#B91C1C] focus:text-[#B91C1C]"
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

function ListingUrlCell({ url }) {
  if (!url) return <span className="text-muted-foreground">—</span>;
  const short = url.replace(/^https?:\/\//i, '').slice(0, 42);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-[220px] items-center gap-1 text-[11px] font-medium text-primary hover:underline"
      title={url}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="truncate">{short}{url.length > 48 ? '…' : ''}</span>
      <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
    </a>
  );
}

export default function AdminListingsPage() {
  const { data: listings = [], isLoading } = useAdminListings();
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
    getSearchText: (l) => `${l.address} ${l.owner} ${l.source} ${l.listingUrl || ''}`,
  });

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
            ? 'Production — live showcase inventory from the platform. Demo listings are hidden.'
            : 'Demo inventory synced with the realtor portal — Crystyl Ranch, 55 Water St, and 75 Park Lane South.'
        }
        actions={table.selectedCount > 0 ? (
          <AdminConfirmButton
            label={`Hide ${table.selectedCount} selected`}
            title="Hide selected listings?"
            description="Selected listings will be hidden from buyers until approved again."
            confirmLabel="Hide"
            className="h-9 px-3 rounded-lg border border-amber-500/30 text-amber-400 text-xs font-semibold"
            onConfirm={() => {
              act(`Hidden ${table.selectedCount} listings`);
              table.clearSelection();
            }}
          />
        ) : null}
      />
      <AdminTableShell
        toolbar={(
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                value={table.search}
                onChange={(e) => table.setSearch(e.target.value)}
                placeholder="Search listings…"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-secondary border border-border text-sm"
              />
            </div>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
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
        <div className="md:hidden divide-y divide-slate-100" data-testid="admin-listings-cards">
          {isLoading && Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4"><div className="h-4 bg-secondary rounded animate-pulse w-2/3" /></div>
          ))}
          {!isLoading && table.pageRows.length === 0 && (
            <div className="p-4"><AdminEmptyState title={isProduction ? 'No live listings yet' : 'No listings found'} compact /></div>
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
                <img src={listing.thumbnailUrl} alt="" className="w-14 h-11 rounded object-cover bg-secondary shrink-0" />
              ) : (
                <div className="w-14 h-11 rounded bg-secondary shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground break-words leading-snug">{listing.address}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
                  <AdminStatusBadge status={listing.status} />
                  {listing.isSample && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30">Sample</span>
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
              <ListingRowActions isProduction={isProduction} onAction={act} large />
            </div>
          ))}
        </div>
        <table className="hidden md:table w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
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
              <th className="text-left px-4 py-3">Owner</th>
              <th className="text-left px-4 py-3">Source</th>
              <th className="text-left px-4 py-3">Status</th>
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
              <tr key={i}><td colSpan={12} className="px-4 py-3"><div className="h-4 bg-secondary rounded animate-pulse w-2/3" /></td></tr>
            ))}
            {!isLoading && table.pageRows.length === 0 && (
              <tr>
                <td colSpan={12} className="p-6">
                  <AdminEmptyState
                    title={isProduction ? 'No live listings yet' : 'No listings found'}
                    description={
                      isProduction
                        ? 'Demo inventory (Crystyl Ranch, Manhattan, Park Lane) is hidden in production.'
                        : undefined
                    }
                  />
                </td>
              </tr>
            )}
            {table.pageRows.map((listing) => (
              <tr key={listing.id} className="h-14 hover:bg-secondary/20">
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={table.selectedIds.has(listing.id)}
                    onChange={() => table.toggleSelect(listing.id)}
                    aria-label={`Select ${listing.address}`}
                  />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                  {formatUploaded(listing.createdAt)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {listing.thumbnailUrl ? (
                      <img src={listing.thumbnailUrl} alt="" className="w-12 h-9 rounded object-cover bg-secondary" />
                    ) : (
                      <div className="w-12 h-9 rounded bg-secondary" />
                    )}
                    <span className="font-medium truncate max-w-[240px]">{listing.address}</span>
                    {listing.isSample && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30">Sample</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">{listing.owner}</td>
                <td className="px-4 py-3 uppercase text-[11px] font-semibold text-muted-foreground">{listing.source}</td>
                <td className="px-4 py-3"><AdminStatusBadge status={listing.status} /></td>
                <td className="px-4 py-3 tabular-nums">{listing.views}</td>
                <td className="px-4 py-3 tabular-nums">{listing.shares}</td>
                <td className="px-4 py-3 tabular-nums">{listing.favorites}</td>
                <td className="px-4 py-3">{listing.aiSummaryGenerated ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3"><ListingUrlCell url={listing.listingUrl} /></td>
                <td className="w-14 px-2 py-0 align-middle">
                  <ListingRowActions isProduction={isProduction} onAction={act} />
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
    </div>
  );
}
