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
        description="Exclude HapSTR team and QA from visitors, signups, folders, listings, workspaces, and analytics so you can iterate on real signal."
        actions={(
          <Link to="/admin/users" className="tap44 text-xs font-semibold text-primary hover:underline">
            Back to Users
          </Link>
        )}
      />

      <div className="mb-4 rounded-xl border border-border/60 bg-secondary/20 p-4 space-y-3">
        <p className="text-sm text-muted-foreground">
          Add by email (<code className="text-[11px]">qa@hapstr.com</code>), domain (
          <code className="text-[11px]">@hapstr.com</code>), or Account ID for unsigned QR visitors.
        </p>
        <form
          className="flex flex-col sm:flex-row gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
        >
          <input
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="email, @domain, or Account ID"
            className="flex-1 h-9 rounded-lg bg-secondary border border-border px-3 text-sm"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            className="sm:w-48 h-9 rounded-lg bg-secondary border border-border px-3 text-sm"
          />
          <button
            type="submit"
            disabled={add.isPending || !raw.trim()}
            className="h-9 px-4 rounded-lg bg-primary text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {add.isPending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Adding…</> : 'Add'}
          </button>
        </form>
        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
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
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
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
              <tr><td colSpan={6} className="px-4 py-6 text-muted-foreground">
                <span className="inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</span>
              </td></tr>
            )}
            {!isLoading && refreshing && (
              <tr><td colSpan={6} className="px-4 py-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Refreshing list…</span>
              </td></tr>
            )}
            {!isLoading && summary.ruleCount === 0 && (
              <tr>
                <td colSpan={6} className="p-6">
                  <AdminEmptyState title="No internal accounts yet" description="Add team emails or domains to filter noise." />
                </td>
              </tr>
            )}
            {builtInRows.map((rule) => (
              <tr key={rule.id} className="opacity-70">
                <td className="px-4 py-3 text-xs uppercase text-muted-foreground">email</td>
                <td className="px-4 py-3 font-mono text-xs">{rule.value}</td>
                <td className="px-4 py-3 text-xs">
                  {rule.hasMatch ? (
                    <span className="text-muted-foreground">{rule.matchedCount} account{rule.matchedCount === 1 ? '' : 's'}</span>
                  ) : (
                    <span className="text-amber-600 font-medium">no matching account</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">Built-in</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">—</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">Locked</td>
              </tr>
            ))}
            {managedRows.map((rule) => (
              <tr key={rule.id} className="hover:bg-secondary/20">
                <td className="px-4 py-3 text-xs uppercase text-muted-foreground">{rule.kind}</td>
                <td className="px-4 py-3 font-mono text-xs">{rule.value}</td>
                <td className="px-4 py-3 text-xs">
                  {rule.hasMatch ? (
                    <span className="text-muted-foreground">{rule.matchedCount} account{rule.matchedCount === 1 ? '' : 's'}</span>
                  ) : (
                    <span className="text-amber-600 font-medium">no matching account</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{rule.added_by_email || '—'}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                  {rule.created_date ? new Date(rule.created_date).toLocaleString() : '—'}
                </td>
                <td className="px-4 py-3">
                  <AdminConfirmButton
                    label="Remove"
                    title="Remove internal rule?"
                    description="This account will count in metrics again."
                    confirmLabel="Remove"
                    className="text-[11px] font-semibold text-red-400"
                    onConfirm={() => remove.mutate(rule.raw?.id || rule.id)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminTableShell>

      <p className="mt-3 text-[11px] text-muted-foreground flex items-center gap-1.5">
        <Shield className="w-3.5 h-3.5" />
        {summary.ruleCount} rules · {summary.matchedAccountCount} matched accounts. Linked from Users and Analytics.
      </p>
    </div>
  );
}
