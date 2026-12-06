import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { toast } from '@/components/ui/use-toast';
import {
  AdminConfirmButton,
  AdminEmptyState,
  AdminPageHeader,
  AdminSkeletonRows,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';
import { getInternalMatcher, parseInternalRuleInput } from '@/lib/internalAccounts';
import { useAdminUsers } from '@/features/admin/hooks/useAdminData';
import { Link } from 'react-router-dom';

async function listInternalAccounts() {
  try {
    const rows = await base44.entities.InternalAccount.list('-created_date', 200);
    return Array.isArray(rows) ? rows : [];
  } catch (err) {
    console.warn('[admin] InternalAccount list failed', err);
    return [];
  }
}

export default function AdminInternalAccountsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  // Matched-account counts use registered users only — never SiteTraffic visitors.
  const { data: users = [] } = useAdminUsers({ includeVisitors: false });
  const { data: rows = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'internal-accounts'],
    queryFn: listInternalAccounts,
  });
  const [raw, setRaw] = useState('');
  const [note, setNote] = useState('');
  const [thisDevice, setThisDevice] = useState(() => {
    try { return localStorage.getItem('hapstr-mark-me-internal') === '1'; } catch { return false; }
  });

  const summary = useMemo(
    () => getInternalMatcher(rows).summarizeAgainstUsers(users),
    [rows, users],
  );

  const add = useMutation({
    mutationFn: async () => {
      const parsed = parseInternalRuleInput(raw);
      if (!parsed) throw new Error('Enter an email, @domain, or Account ID');
      return base44.entities.InternalAccount.create({
        kind: parsed.kind,
        value: parsed.value,
        note: note || '',
        added_by: user?.id || '',
        added_by_email: user?.email || '',
      });
    },
    onSuccess: async (created) => {
      setRaw('');
      setNote('');
      if (created?.id) {
        qc.setQueryData(['admin', 'internal-accounts'], (old = []) => {
          const list = Array.isArray(old) ? old : [];
          if (list.some((r) => r.id === created.id)) return list;
          return [created, ...list];
        });
      }
      await qc.invalidateQueries({ queryKey: ['admin', 'internal-accounts'] });
      await refetch();
      qc.invalidateQueries({ queryKey: ['admin'] });
      toast({ title: 'Internal account added' });
    },
    onError: (err) => {
      console.warn('[admin] add internal failed', err);
      toast({ title: 'Couldn\'t add', description: 'Retry in a moment.', variant: 'destructive' });
    },
  });

  const remove = useMutation({
    mutationFn: (id) => base44.entities.InternalAccount.delete(id),
    onSuccess: async (_res, id) => {
      qc.setQueryData(['admin', 'internal-accounts'], (old = []) =>
        (Array.isArray(old) ? old : []).filter((r) => r.id !== id),
      );
      await qc.invalidateQueries({ queryKey: ['admin', 'internal-accounts'] });
      await refetch();
      qc.invalidateQueries({ queryKey: ['admin'] });
      toast({ title: 'Removed from internal list' });
    },
  });

  const refreshing = isFetching || add.isPending || remove.isPending;
  const builtInRows = summary.rules.filter((r) => r.source === 'built-in');
  const managedRows = summary.rules.filter((r) => r.source === 'managed');

  return (
    <div>
      <AdminPageHeader
        title="Internal accounts"
        description="Keep HapSTR team and QA out of visitors, signups, folders, listings, workspaces and analytics, so every number is real."
        back={{ to: '/admin/settings', label: 'Settings' }}
        actions={(
          <Link to="/admin/users" className="adm-btn adm-press">
            View users
          </Link>
        )}
      />

      <div className="adm-reveal mb-6 rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6 space-y-4">
        <div>
          <h2 className="text-[16px] font-semibold leading-6 text-ds-text-1">Add an internal account</h2>
          <p className="mt-1 text-[14px] leading-5 text-ds-text-2">
            Use an email (<code className="rounded bg-ds-surface-2 px-1 text-[12px]">qa@hapstr.com</code>), a domain (
            <code className="rounded bg-ds-surface-2 px-1 text-[12px]">@hapstr.com</code>) or an Account ID for QR visitors who never signed up.
          </p>
        </div>
        <form
          className="flex flex-col sm:flex-row gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
        >
          <input
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="email, @domain, or Account ID"
            aria-label="Email, domain or Account ID"
            className="adm-input flex-1"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            aria-label="Note (optional)"
            className="adm-input sm:w-56"
          />
          <button
            type="submit"
            disabled={add.isPending || !raw.trim()}
            className="adm-btn adm-btn-primary adm-press"
          >
            {add.isPending ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden /> Adding…</> : 'Add account'}
          </button>
        </form>
        <label className="inline-flex items-center gap-2 text-[14px] text-ds-text-2 cursor-pointer">
          <input
            type="checkbox"
            checked={thisDevice}
            onChange={(e) => {
              const on = e.target.checked;
              setThisDevice(on);
              try {
                localStorage.setItem('hapstr-mark-me-internal', on ? '1' : '0');
                if (on && user?.email) {
                  setRaw(user.email);
                }
              } catch { /* private mode */ }
            }}
          />
          This is me / my device — treat my account as internal when browsing
        </label>
      </div>

      <AdminTableShell>
        <table className="w-full">
          <thead>
            <tr>
              <th className="text-left px-4 py-3">Kind</th>
              <th className="text-left px-4 py-3">Value</th>
              <th className="text-left px-4 py-3">Match</th>
              <th className="text-left px-4 py-3">Added by</th>
              <th className="text-left px-4 py-3">When</th>
              <th className="text-left px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && (
              <AdminSkeletonRows rows={4} cols={6} />
            )}
            {!isLoading && refreshing && (
              <tr><td colSpan={6} className="px-4 py-2 text-[12px] text-ds-text-2" role="status">
                <span className="inline-flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> Refreshing list…</span>
              </td></tr>
            )}
            {!isLoading && summary.ruleCount === 0 && (
              <tr>
                <td colSpan={6} className="p-6">
                  <AdminEmptyState compact icon={Shield} title="No internal accounts yet" description="Add a team email or domain above to keep it out of your numbers." />
                </td>
              </tr>
            )}
            {builtInRows.map((rule) => (
              <tr key={rule.id} className="bg-[#F8FAFC]">
                <td className="px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-ds-text-2">email</td>
                <td className="px-4 py-3 font-mono text-[12px] text-ds-text-1 break-all">{rule.value}</td>
                <td className="px-4 py-3 text-[12px]">
                  {rule.hasMatch ? (
                    <span className="text-ds-text-2">{rule.matchedCount} account{rule.matchedCount === 1 ? '' : 's'}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]"><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />No match yet</span>
                  )}
                </td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2">HapSTR</td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2">—</td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2">Built-in · locked</td>
              </tr>
            ))}
            {managedRows.map((rule) => (
              <tr key={rule.id}>
                <td className="px-4 py-3 text-[12px] font-semibold uppercase tracking-[0.04em] text-ds-text-2">{rule.kind}</td>
                <td className="px-4 py-3 font-mono text-[12px] text-ds-text-1 break-all">{rule.value}</td>
                <td className="px-4 py-3 text-[12px]">
                  {rule.hasMatch ? (
                    <span className="text-ds-text-2">{rule.matchedCount} account{rule.matchedCount === 1 ? '' : 's'}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]"><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />No match yet</span>
                  )}
                </td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2">{rule.added_by_email || '—'}</td>
                <td className="px-4 py-3 text-[12px] text-ds-text-2 whitespace-nowrap">
                  {rule.created_date ? new Date(rule.created_date).toLocaleString() : '—'}
                </td>
                <td className="px-4 py-3">
                  <AdminConfirmButton
                    label="Remove"
                    title="Remove internal rule?"
                    description="This account will count in metrics again."
                    confirmLabel="Remove"
                    className="adm-btn adm-btn-sm adm-btn-danger"
                    onConfirm={() => remove.mutate(rule.raw?.id || rule.id)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>

      <p className="mt-4 text-[12px] text-ds-text-2 flex items-center gap-2">
        <Shield className="w-3.5 h-3.5" aria-hidden />
        {summary.ruleCount} rules · {summary.matchedAccountCount} matched accounts. Linked from Users and Analytics.
      </p>
    </div>
  );
}
