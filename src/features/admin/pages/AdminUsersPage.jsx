import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { format } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminKpis, useAdminUsers } from '@/features/admin/hooks/useAdminData';
import { useAdminTable } from '@/features/admin/hooks/useAdminTable';
import {
  accountIdForAdminUser,
  formatAnonymousVisitorLabel,
  isAnonymousVisitorRow,
} from '@/lib/adminAccountId';
import { getInternalMatcher, parseInternalRuleInput } from '@/lib/internalAccounts';
import { useVisitorCount } from '@/hooks/useVisitorCount';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import {
  AdminConfirmButton,
  AdminEmptyState,
  AdminKpiCard,
  AdminPageHeader,
  AdminSortHeader,
  AdminStatusBadge,
  AdminTablePagination,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';

async function loadInternalRules() {
  try {
    const rows = await base44.entities.InternalAccount.list('-created_date', 200);
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function displayNameForUser(user) {
  if (isAnonymousVisitorRow(user)) return formatAnonymousVisitorLabel(user);
  return user.name || accountIdForAdminUser(user);
}

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [showAnonymousVisitors, setShowAnonymousVisitors] = useState(false);
  const { data: users = [], isLoading } = useAdminUsers({ includeVisitors: showAnonymousVisitors });
  const { data: kpis, isLoading: kpisLoading, isError: kpisError, refetch: refetchKpis, isFetching: kpisFetching } = useAdminKpis();
  const visitorCount = useVisitorCount();
  const { data: internalRules = [] } = useQuery({
    queryKey: ['admin', 'internal-accounts'],
    queryFn: loadInternalRules,
  });
  const { isProduction } = useAdminDashboardMode();
  const [role, setRole] = useState('all');
  const [hideInternal, setHideInternal] = useState(true);
  const [showInternalOnly, setShowInternalOnly] = useState(false);

  const matcher = useMemo(() => getInternalMatcher(internalRules), [internalRules]);
  const isInternal = (u) => matcher.matches(u);
  const registeredUsers = useMemo(
    () => users.filter((u) => !isAnonymousVisitorRow(u)),
    [users],
  );
  const internalCount = useMemo(
    () => matcher.summarizeAgainstUsers(registeredUsers).matchedAccountCount,
    [registeredUsers, matcher],
  );

  const roleFiltered = users.filter((u) => {
    if (role !== 'all' && u.role !== role) return false;
    if (role === 'visitor' && !showAnonymousVisitors) return false;
    const internal = isInternal(u);
    if (showInternalOnly) return internal;
    if (hideInternal && internal) return false;
    return true;
  });

  const table = useAdminTable(roleFiltered, {
    pageSize: 8,
    defaultSortKey: 'signupDate',
    defaultSortDir: 'desc',
    getSearchText: (u) => `${displayNameForUser(u)} ${u.email || ''} ${accountIdForAdminUser(u)} ${u.country || ''}`,
  });

  const markInternal = async (row) => {
    try {
      const parsed = row.email
        ? parseInternalRuleInput(row.email)
        : parseInternalRuleInput(accountIdForAdminUser(row));
      if (!parsed) throw new Error('missing value');
      await base44.entities.InternalAccount.create({
        kind: parsed.kind,
        value: parsed.value,
        note: 'Marked from Users',
        added_by: me?.id || '',
        added_by_email: me?.email || '',
      });
      qc.invalidateQueries({ queryKey: ['admin'] });
      toast({ title: 'Marked as internal' });
    } catch (err) {
      console.warn('[admin] mark internal failed', err);
      toast({ title: 'Couldn\'t mark internal', description: 'Retry in a moment.', variant: 'destructive' });
    }
  };

  const action = (label) => {
    toast({
      title: label,
      description: isProduction
        ? 'Connect user-management actions to Base44 to persist.'
        : 'Action recorded (mock). Switch to production to manage live users.',
    });
  };

  const visitors = visitorCount ?? kpis?.visitors ?? kpis?.totalUsers ?? 0;
  const signedUp = kpis?.signedUpUsers ?? registeredUsers.filter((u) => u.role !== 'visitor').length;
  const buyers = kpis?.buyers ?? registeredUsers.filter((u) => u.role === 'buyer').length;
  const realtors = kpis?.realtors ?? registeredUsers.filter((u) => u.role === 'realtor').length;
  const excludedNote = kpis?.internalExcludedLabel
    || (kpis?.internalExcluded
      ? `${kpis.internalExcluded} internal accounts excluded`
      : (internalCount ? `${internalCount} internal accounts excluded` : null));

  return (
    <div>
      <AdminPageHeader
        title="Users"
        description={
          isProduction
            ? 'Signups are real accounts. Anonymous visitors are counted separately; turn on “Show anonymous visitors” to see them here.'
            : 'Demo personas for walkthroughs. Click Go live in the header to hide mockups.'
        }
        actions={(
          <div className="flex items-center gap-3">
            {table.selectedCount > 0 ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{table.selectedCount} selected</span>
                <AdminConfirmButton
                  label="Suspend selected"
                  title="Suspend selected users?"
                  description="Selected accounts will lose access until reactivated."
                  confirmLabel="Suspend"
                  className="h-9 px-3 rounded-lg border border-amber-500/30 text-amber-400 text-xs font-semibold"
                  onConfirm={() => {
                    action(`Suspended ${table.selectedCount} users`);
                    table.clearSelection();
                  }}
                />
              </div>
            ) : null}
          </div>
        )}
      />

      {kpisLoading && visitorCount == null ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-secondary/40 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
          <AdminKpiCard
            label="Visitors · all time"
            value={Number(visitors || 0).toLocaleString()}
            sub="Since launch, as on the landing page. Dashboard shows the chosen range."

          />
          <AdminKpiCard
            label="Signups"
            value={Number(signedUp || 0).toLocaleString()}
            sub={`table · ${table.total.toLocaleString()} rows${role === 'all' && !showInternalOnly ? '' : ' (filtered)'}`}
          />
          <AdminKpiCard label="Buyers" value={Number(buyers || 0).toLocaleString()} />
          <AdminKpiCard label="Realtors" value={Number(realtors || 0).toLocaleString()} />
          <AdminKpiCard label="New Signups Today" value={kpis?.newSignupsToday || 0} />
        </div>
      )}
      <p className="mb-4 -mt-1 text-xs text-slate-500">
        {excludedNote ? `${excludedNote} from these counts. ` : 'No internal accounts are excluded from these counts. '}
        <Link to="/admin/settings/internal" className="tap44 inline-flex items-center font-semibold text-primary hover:underline">
          Manage internal accounts
        </Link>
      </p>
      {kpisError ? (
        <p className="mb-3 text-xs text-amber-600 flex items-center gap-2">
          Couldn&apos;t refresh some metrics.
          <button type="button" className="font-semibold text-primary" onClick={() => refetchKpis()}>
            {kpisFetching ? 'Retrying…' : 'Retry'}
          </button>
        </p>
      ) : null}

      <AdminTableShell
        toolbar={(
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                value={table.search}
                onChange={(e) => table.setSearch(e.target.value)}
                placeholder="Search name, email, account ID…"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-secondary border border-border text-sm"
              />
            </div>
            <select
              value={role}
              onChange={(e) => {
                const next = e.target.value;
                setRole(next);
                if (next === 'visitor') setShowAnonymousVisitors(true);
              }}
              className="h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
            >
              <option value="all">All roles</option>
              <option value="buyer">Buyer</option>
              <option value="realtor">Realtor</option>
              <option value="admin">Admin</option>
              <option value="visitor">Visitor</option>
            </select>
            <label className="flex items-center gap-2 h-9 px-3 rounded-lg bg-secondary border border-border text-xs cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={showAnonymousVisitors}
                onChange={(e) => {
                  const on = e.target.checked;
                  setShowAnonymousVisitors(on);
                  if (!on && role === 'visitor') setRole('all');
                }}
                className="accent-slate-600"
              />
              Show anonymous visitors
            </label>
            <label className="flex items-center gap-2 h-9 px-3 rounded-lg bg-secondary border border-border text-xs cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={showInternalOnly || !hideInternal}
                onChange={(e) => {
                  const on = e.target.checked;
                  setHideInternal(!on);
                  if (!on) setShowInternalOnly(false);
                }}
                className="accent-violet-500"
              />
              Show internal{internalCount ? ` (${internalCount})` : ''}
            </label>
          </div>
        )}
      >
        <div className="md:hidden divide-y divide-slate-100" data-testid="admin-users-cards">
          {isLoading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-4"><div className="h-4 bg-secondary rounded animate-pulse w-2/3" /></div>
          ))}
          {!isLoading && table.pageRows.length === 0 && (
            <div className="p-4">
              <AdminEmptyState title={isProduction ? 'No live users yet' : 'No users match your filters'} compact />
            </div>
          )}
          {table.pageRows.map((user) => {
            const label = displayNameForUser(user);
            const anonymous = isAnonymousVisitorRow(user);
            const internal = isInternal(user);
            return (
              <div key={user.id} className={`p-4 ${internal ? 'opacity-60' : ''}`}>
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-2.5 shrink-0"
                    checked={table.selectedIds.has(user.id)}
                    onChange={() => table.toggleSelect(user.id)}
                    aria-label={`Select ${label}`}
                  />
                  <div className="w-9 h-9 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                    {anonymous ? 'A' : (label || '?').slice(0, 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Link to={`/admin/users/${user.id}`} className="font-medium text-foreground break-words">{label}</Link>
                      {internal && (
                        <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/15 text-violet-400 border border-violet-500/30">Internal</span>
                      )}
                    </div>
                    <p className="text-[12px] text-muted-foreground break-all">{user.email || accountIdForAdminUser(user)}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
                      <span className="capitalize">{user.role}</span>
                      <AdminStatusBadge status={user.status} />
                      <span>{user.signupDate ? format(new Date(user.signupDate), 'MMM d, yyyy') : '—'}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 pl-[3.25rem]">
                  <Link to={`/admin/users/${user.id}`} className="tap44 inline-flex min-h-[44px] items-center text-[13px] font-semibold text-primary">View</Link>
                  {!internal && (
                    <button type="button" onClick={() => markInternal(user)} className="tap44 min-h-[44px] text-[13px] font-semibold text-violet-400">
                      Mark as internal
                    </button>
                  )}
                  <AdminConfirmButton
                    label="Suspend"
                    title={`Suspend ${label}?`}
                    description="This user will be blocked from signing in until reactivated."
                    confirmLabel="Suspend"
                    className="tap44 min-h-[44px] text-[13px] font-semibold text-amber-400"
                    onConfirm={() => action('Suspend user')}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <table className="hidden md:table w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 w-10">
                <input
                  type="checkbox"
                  aria-label="Select all on page"
                  checked={table.pageRows.length > 0 && table.pageRows.every((u) => table.selectedIds.has(u.id))}
                  onChange={table.toggleSelectAllPage}
                />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Signup" sortKey="signupDate" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">Account</th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="User" sortKey="name" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Role" sortKey="role" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Country</th>
              <th className="text-left px-4 py-3">Signup source</th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="Workspaces" sortKey="workspaceCount" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3">
                <AdminSortHeader label="AI usage" sortKey="aiUsage" activeKey={table.sortKey} sortDir={table.sortDir} onSort={table.toggleSort} />
              </th>
              <th className="text-left px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && Array.from({ length: 6 }).map((_, i) => (
              <tr key={i}><td colSpan={11} className="px-4 py-3"><div className="h-4 bg-secondary rounded animate-pulse w-2/3" /></td></tr>
            ))}
            {!isLoading && table.pageRows.length === 0 && (
              <tr>
                <td colSpan={11} className="p-6">
                  <AdminEmptyState
                    title={isProduction ? 'No live users yet' : 'No users match your filters'}
                    description={
                      isProduction
                        ? 'As people sign up or visit, they will appear here. Demo names like Carlos Mendez are hidden in production.'
                        : undefined
                    }
                  />
                </td>
              </tr>
            )}
            {table.pageRows.map((user) => {
              const accountId = accountIdForAdminUser(user);
              const label = displayNameForUser(user);
              const anonymous = isAnonymousVisitorRow(user);
              const internal = isInternal(user);
              return (
              <tr key={user.id} className={internal ? 'hover:bg-secondary/20 opacity-60' : 'hover:bg-secondary/20'}>
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={table.selectedIds.has(user.id)}
                    onChange={() => table.toggleSelect(user.id)}
                    aria-label={`Select ${label}`}
                  />
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                  {user.signupDate ? format(new Date(user.signupDate), 'MMM d, yyyy') : '—'}
                </td>
                <td className="px-4 py-3">
                  {user.isRegistered ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Registered
                    </span>
                  ) : (
                    <span
                      className="inline-flex max-w-[180px] items-center gap-1.5 font-mono text-[10px] font-semibold text-slate-300 whitespace-nowrap"
                      title={`Guest account ID · ${accountId}`}
                    >
                      <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-muted-foreground" />
                      <span className="truncate">{anonymous ? `Guest · ${accountId.slice(-3)}` : accountId}</span>
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                      {anonymous ? 'A' : (label || '?').slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link to={`/admin/users/${user.id}`} className="font-medium text-foreground hover:text-primary truncate">
                          {label}
                        </Link>
                        {internal && (
                          <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/15 text-violet-400 border border-violet-500/30">
                            Internal
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {user.email || (anonymous ? accountId : accountId)}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 capitalize">{user.role}</td>
                <td className="px-4 py-3"><AdminStatusBadge status={user.status} /></td>
                <td className="px-4 py-3 align-top">
                  {(() => {
                    const country =
                      user.country && user.country !== '—'
                        ? user.country
                        : user.signupCountry && user.signupCountry !== '—'
                          ? user.signupCountry
                          : '';
                    if (!user.city && !user.signupState && !country) {
                      return <span className="text-xs text-muted-foreground">—</span>;
                    }
                    return (
                      <div className="flex flex-col text-xs leading-tight">
                        {user.city && <span>{user.city}</span>}
                        {user.signupState && <span className="text-muted-foreground">{user.signupState}</span>}
                        {country && <span className="font-medium">{country}</span>}
                      </div>
                    );
                  })()}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {user.signupTrafficSource && user.signupTrafficSource !== '—'
                    ? user.signupTrafficSource
                    : '—'}
                </td>
                <td className="px-4 py-3 tabular-nums">{user.workspaceCount || 0}</td>
                <td className="px-4 py-3 tabular-nums">{user.aiUsage || 0}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    <Link to={`/admin/users/${user.id}`} className="text-[11px] font-semibold text-primary hover:underline">View</Link>
                    {!internal && (
                      <button
                        type="button"
                        onClick={() => markInternal(user)}
                        className="text-[11px] font-semibold text-violet-400 hover:underline"
                      >
                        Mark as internal
                      </button>
                    )}
                    <AdminConfirmButton
                      label="Suspend"
                      title={`Suspend ${label}?`}
                      description="This user will be blocked from signing in until reactivated."
                      confirmLabel="Suspend"
                      className="text-[11px] font-semibold text-amber-400 hover:underline"
                      onConfirm={() => action('Suspend user')}
                    />
                  </div>
                </td>
              </tr>
              );
            })}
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
