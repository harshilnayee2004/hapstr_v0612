import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/use-toast';
import { useAdminDashboardMode, useAdminKpis, useAdminUsers } from '@/features/admin/hooks/useAdminData';
import { useAdminTable } from '@/features/admin/hooks/useAdminTable';
import { formatShortDate } from '@/lib/adminUpdatedAt';
import {
  accountIdForAdminUser,
  describeAccountId,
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
  AdminErrorState,
  AdminExportButton,
  AdminKpiCard,
  AdminPageHeader,
  AdminSearchInput,
  AdminSkeletonCards,
  AdminSortHeader,
  AdminStatusBadge,
  AdminTablePagination,
  AdminTableShell,
  AdminUpdatedAt,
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
  return user.name || describeAccountId(accountIdForAdminUser(user));
}

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [showAnonymousVisitors, setShowAnonymousVisitors] = useState(false);
  const { data: users = [], isLoading, isError: usersError, refetch: refetchUsers, dataUpdatedAt: usersUpdatedAt, isFetching: usersFetching } = useAdminUsers({ includeVisitors: showAnonymousVisitors });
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

  const exportRows = table.selectedCount > 0
    ? table.viewRows.filter((u) => table.selectedIds.has(u.id))
    : table.viewRows;
  const exportColumns = [
    { label: 'Name', get: (u) => (isAnonymousVisitorRow(u) ? '' : u.name) },
    { label: 'Email', key: 'email' },
    { label: 'Account ID', get: (u) => accountIdForAdminUser(u) },
    { label: 'Role', key: 'role' },
    { label: 'Status', key: 'status' },
    { label: 'Signup date', get: (u) => (u.signupDate ? new Date(u.signupDate) : '') },
    { label: 'Country', get: (u) => u.country || u.signupCountry || '' },
    { label: 'State', key: 'signupState' },
    { label: 'City', key: 'city' },
    { label: 'Signup source', key: 'signupTrafficSource' },
    { label: 'Workspaces', key: 'workspaceCount' },
    { label: 'AI usage', key: 'aiUsage' },
    { label: 'Internal', get: (u) => (isInternal(u) ? 'yes' : 'no') },
  ];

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
            ? 'Everyone who signed up. Anonymous visitors are hidden — switch on “Show anonymous visitors” to include them.'
            : 'Demo personas for walkthroughs. Click Go live in the header to hide mockups.'
        }
        actions={(
          <div className="flex flex-wrap items-center gap-3">
            <AdminUpdatedAt updatedAt={usersUpdatedAt} onRefresh={() => refetchUsers()} refreshing={usersFetching} />
            <AdminExportButton
              name={table.selectedCount > 0 ? 'users-selected' : 'users'}
              columns={exportColumns}
              rows={exportRows}
            />
            {table.selectedCount > 0 ? (
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-ds-text-2">{table.selectedCount} selected</span>
                <button type="button" className="adm-btn adm-btn-sm adm-press" onClick={table.clearSelection}>Clear</button>
                <AdminConfirmButton
                  label="Suspend selected"
                  title="Suspend selected users?"
                  description="Selected accounts will lose access until reactivated."
                  confirmLabel="Suspend"
                  className="adm-btn adm-btn-sm adm-btn-danger"
                  disabled={isProduction}
                  disabledReason="Suspending users is not connected to live data yet."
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
        <div className="mb-4">
          <AdminSkeletonCards count={5} />
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 mb-4">
          {/* Daisy: signups first (this page is about accounts); dev-speak "table · N rows" removed. */}
          <AdminKpiCard
            label="Signups"
            value={Number(signedUp || 0).toLocaleString()}
            sub={role === 'all' && !showInternalOnly ? 'All time' : `${table.total.toLocaleString()} shown with filters`}
          />
          <AdminKpiCard label="Buyers" value={Number(buyers || 0).toLocaleString()} />
          <AdminKpiCard label="Realtors" value={Number(realtors || 0).toLocaleString()} />
          <AdminKpiCard label="New today" value={kpis?.newSignupsToday || 0} />
          <AdminKpiCard
            label="Visitors · all time"
            value={Number(visitors || 0).toLocaleString()}
            sub="Since launch"
          />
        </div>
      )}
      <p className="mb-6 text-[12px] leading-5 text-ds-text-2">
        {excludedNote ? `${excludedNote} from these counts. ` : 'No internal accounts are excluded from these counts. '}
        <Link to="/admin/settings/internal" className="adm-link">
          Manage internal accounts
        </Link>
      </p>
      {kpisError ? (
        <p role="status" className="mb-4 rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[14px] text-[#92400E] flex items-center justify-between gap-3">
          Couldn&apos;t refresh some numbers — showing the last ones we had.
          <button type="button" className="adm-btn adm-btn-sm adm-press" onClick={() => refetchKpis()}>
            {kpisFetching ? 'Retrying…' : 'Retry'}
          </button>
        </p>
      ) : null}

      {usersError ? (
        <AdminErrorState title="Couldn't load users" onRetry={() => refetchUsers()} />
      ) : (
      <AdminTableShell
        toolbar={(
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <AdminSearchInput
              value={table.search}
              onChange={table.setSearch}
              placeholder="Search name, email, account ID…"
              label="Search users"
            />
            <select
              value={role}
              onChange={(e) => {
                const next = e.target.value;
                setRole(next);
                if (next === 'visitor') setShowAnonymousVisitors(true);
              }}
              aria-label="Filter by role"
              className="adm-input sm:w-auto pr-8"
            >
              <option value="all">All roles</option>
              <option value="buyer">Buyer</option>
              <option value="realtor">Realtor</option>
              <option value="admin">Admin</option>
              <option value="visitor">Visitor</option>
            </select>
            <label className="adm-btn adm-press cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={showAnonymousVisitors}
                onChange={(e) => {
                  const on = e.target.checked;
                  setShowAnonymousVisitors(on);
                  if (!on && role === 'visitor') setRole('all');
                }}
                className="h-4 w-4 accent-[#0F172A]"
              />
              Show anonymous visitors
            </label>
            <label className="adm-btn adm-press cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={showInternalOnly || !hideInternal}
                onChange={(e) => {
                  const on = e.target.checked;
                  setHideInternal(!on);
                  if (!on) setShowInternalOnly(false);
                }}
                className="h-4 w-4 accent-[#6D28D9]"
              />
              Show internal{internalCount ? ` (${internalCount})` : ''}
            </label>
          </div>
        )}
      >
        <div className="md:hidden divide-y divide-slate-100" data-testid="admin-users-cards">
          {isLoading && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-4"><div className="ds-skel h-4 w-2/3" /><div className="ds-skel mt-2 h-3 w-1/3" /></div>
          ))}
          {!isLoading && table.pageRows.length === 0 && (
            <div className="p-4">
              <AdminEmptyState icon={Users} title={table.search ? 'No users match that search' : (isProduction ? 'No users yet' : 'No users match your filters')} description={table.search ? 'Try a name, email or account ID.' : undefined} compact action={table.search ? <button type="button" onClick={() => table.setSearch('')} className="adm-btn adm-btn-sm adm-press">Clear search</button> : null} />
            </div>
          )}
          {table.pageRows.map((user) => {
            const label = displayNameForUser(user);
            const anonymous = isAnonymousVisitorRow(user);
            const internal = isInternal(user);
            return (
              <div key={user.id} className={`p-4 ${internal ? 'bg-[#F8FAFC]' : ''}`}>
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-2.5 shrink-0"
                    checked={table.selectedIds.has(user.id)}
                    onChange={() => table.toggleSelect(user.id)}
                    aria-label={`Select ${label}`}
                  />
                  <div className="w-10 h-10 rounded-full bg-ds-surface-2 text-ds-text-1 text-[14px] font-bold flex items-center justify-center shrink-0" aria-hidden>
                    {anonymous ? 'A' : (label || '?').slice(0, 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Link to={`/admin/users/${user.id}`} className="text-[16px] font-semibold text-ds-text-1 break-words">{label}</Link>
                      {internal && (
                        <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-full text-[12px] font-semibold bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">Internal</span>
                      )}
                    </div>
                    <p className="text-[12px] text-ds-text-3 break-all">{user.email || describeAccountId(accountIdForAdminUser(user))}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ds-text-2">
                      <span className="capitalize">{user.role}</span>
                      <AdminStatusBadge status={user.status} />
                      <span>{formatShortDate(user.signupDate)}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 pl-[4.25rem]">
                  <Link to={`/admin/users/${user.id}`} className="adm-btn adm-btn-sm adm-press">View</Link>
                  {!internal && (
                    <button type="button" onClick={() => markInternal(user)} className="adm-btn adm-btn-sm adm-press border-transparent">
                      Mark as internal
                    </button>
                  )}
                  <AdminConfirmButton
                    label="Suspend"
                    title={`Suspend ${label}?`}
                    description="This user will be blocked from signing in until reactivated."
                    confirmLabel="Suspend"
                    className="adm-btn adm-btn-sm adm-btn-danger border-transparent"
                    disabled={isProduction}
                    disabledReason="Suspending users is not connected to live data yet."
                    onConfirm={() => action('Suspend user')}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <table className="hidden md:table w-full">
          <thead>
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
              <tr key={i}><td colSpan={11} className="px-4 py-4"><div className="ds-skel h-4" style={{ width: `${60 + (i % 3) * 12}%` }} /></td></tr>
            ))}
            {!isLoading && table.pageRows.length === 0 && (
              <tr>
                <td colSpan={11} className="p-6">
                  <AdminEmptyState
                    icon={Users}
                    title={table.search ? 'No users match that search' : (isProduction ? 'No users yet' : 'No users match your filters')}
                    description={table.search ? 'Try a name, email or account ID.' : 'People appear here as soon as they sign up.'}
                    action={table.search ? <button type="button" onClick={() => table.setSearch('')} className="adm-btn adm-btn-sm adm-press">Clear search</button> : null}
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
              <tr key={user.id} className={internal ? 'bg-[#F8FAFC]' : ''}>
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={table.selectedIds.has(user.id)}
                    onChange={() => table.toggleSelect(user.id)}
                    aria-label={`Select ${label}`}
                  />
                </td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2 whitespace-nowrap">
                  {formatShortDate(user.signupDate)}
                </td>
                <td className="px-4 py-3">
                  {user.isRegistered ? (
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#15803D] whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" aria-hidden /> Registered
                    </span>
                  ) : (
                    <span
                      className="inline-flex max-w-[180px] items-center gap-1.5 font-mono text-[12px] text-ds-text-3 whitespace-nowrap"
                      title={`Account ID · ${accountId}`}
                    >
                      <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-muted-foreground" />
                      <span className="truncate">{anonymous ? `Guest · ${accountId.slice(-3)}` : describeAccountId(accountId)}</span>
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-ds-surface-2 text-ds-text-1 text-[12px] font-bold flex items-center justify-center shrink-0" aria-hidden>
                      {anonymous ? 'A' : (label || '?').slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link to={`/admin/users/${user.id}`} className="font-semibold text-ds-text-1 hover:underline underline-offset-2 truncate">
                          {label}
                        </Link>
                        {internal && (
                          <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-full text-[12px] font-semibold bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">
                            Internal
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-ds-text-3">
                        {user.email || describeAccountId(accountId)}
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
                      return <span className="text-[12px] text-ds-text-3">—</span>;
                    }
                    return (
                      <div className="flex flex-col text-[12px] leading-4">
                        {user.city && <span>{user.city}</span>}
                        {user.signupState && <span className="text-muted-foreground">{user.signupState}</span>}
                        {country && <span className="font-medium">{country}</span>}
                      </div>
                    );
                  })()}
                </td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2">
                  {user.signupTrafficSource && user.signupTrafficSource !== '—'
                    ? user.signupTrafficSource
                    : '—'}
                </td>
                <td className="px-4 py-3 tabular-nums">{user.workspaceCount || 0}</td>
                <td className="px-4 py-3 tabular-nums">{user.aiUsage || 0}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 whitespace-nowrap">
                    <Link to={`/admin/users/${user.id}`} className="adm-btn adm-btn-sm adm-press">View</Link>
                    {!internal && (
                      <button
                        type="button"
                        onClick={() => markInternal(user)}
                        className="adm-btn adm-btn-sm adm-press border-transparent"
                      >
                        Mark as internal
                      </button>
                    )}
                    <AdminConfirmButton
                      label="Suspend"
                      title={`Suspend ${label}?`}
                      description="This user will be blocked from signing in until reactivated."
                      confirmLabel="Suspend"
                      className="adm-btn adm-btn-sm adm-btn-danger border-transparent"
                      disabled={isProduction}
                      disabledReason="Suspending users is not connected to live data yet."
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
      )}
    </div>
  );
}
