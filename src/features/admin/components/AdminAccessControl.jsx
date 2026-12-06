import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { MailPlus, Shield } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import {
  useAdminAccessRoles,
  useAdminMe,
  useAdminTeam,
  useDeleteAdmin,
  useInviteAdmin,
  useUpdateAdminAccessRole,
} from '@/features/admin/hooks/useAdminData';
import {
  AdminConfirmButton,
  AdminEmptyState,
  AdminStatusBadge,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';
import { normalizeEmail, isPlatformAdmin } from '@/lib/adminAuth';
import { useAuth } from '@/lib/AuthContext';

const ROLE_BADGE = {
  owner: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
  editor: 'bg-primary/15 text-primary border-primary/25',
  view: 'bg-sky-500/15 text-sky-300 border-sky-500/25',
};

function AccessRoleBadge({ role, label }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${ROLE_BADGE[role] || ROLE_BADGE.view}`}>
      {label || role}
    </span>
  );
}

function errorMessage(err) {
  return err?.response?.data?.error || err?.message || 'Something went wrong';
}

export default function AdminAccessControl() {
  const { user } = useAuth();
  const { data: me, isError: meError, error: meLoadError } = useAdminMe();
  const { data: members = [], isLoading, isError, error, refetch } = useAdminTeam();
  const { data: roles = [] } = useAdminAccessRoles();
  const invite = useInviteAdmin();
  const updateRole = useUpdateAdminAccessRole();
  const remove = useDeleteAdmin();

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [accessRole, setAccessRole] = useState('view');
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const roleLabel = useMemo(() => {
    const map = Object.fromEntries(roles.map((r) => [r.value, r.label]));
    return (value) => map[value] || value;
  }, [roles]);

  const currentEmail = normalizeEmail(user?.email);
  const isOwnerAccount = isPlatformAdmin(user);
  const canManage = Boolean(me?.canManage) || me?.accessRole === 'owner' || isOwnerAccount;
  const meLoadErrorMessage = meError
    ? (meLoadError?.response?.data?.error || meLoadError?.message || 'Could not verify admin permissions')
    : null;
  const meLoadErrorStatus = meError ? (meLoadError?.response?.status || meLoadError?.status) : null;

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === members.length) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(members.map((m) => m.id)));
  };

  const handleInvite = async (event) => {
    event.preventDefault();
    if (!canManage) {
      toast({ title: 'Owner access required', description: 'Only owners can invite admins.', variant: 'destructive' });
      return;
    }
    try {
      await invite.mutateAsync({ email, name, accessRole });
      toast({
        title: 'Invite email sent',
        description: `${email} will receive an email to join as ${roleLabel(accessRole)}.`,
      });
      setEmail('');
      setName('');
      setAccessRole('view');
    } catch (err) {
      toast({
        title: 'Invite failed',
        description: errorMessage(err),
        variant: 'destructive',
      });
    }
  };

  const handleRoleChange = async (id, nextRole) => {
    if (!canManage) {
      toast({ title: 'Owner access required', variant: 'destructive' });
      return;
    }
    try {
      await updateRole.mutateAsync({ id, accessRole: nextRole });
      toast({ title: 'Role updated', description: `Access set to ${roleLabel(nextRole)}.` });
    } catch (err) {
      toast({
        title: 'Could not update role',
        description: errorMessage(err),
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async (id) => {
    if (!canManage) {
      toast({ title: 'Owner access required', variant: 'destructive' });
      return;
    }
    try {
      await remove.mutateAsync(id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      toast({ title: 'Admin removed' });
    } catch (err) {
      toast({
        title: 'Could not delete',
        description: errorMessage(err),
        variant: 'destructive',
      });
    }
  };

  const handleBulkDelete = async () => {
    const ids = [...selectedIds];
    for (const id of ids) {
      // Sequential so last-owner guard stays accurate.
      // eslint-disable-next-line no-await-in-loop
      await handleDelete(id);
    }
  };

  return (
    <section className="rounded-xl border border-border/60 bg-card overflow-hidden">
      <div className="px-4 py-4 border-b border-border/50 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            Admin access control
          </h2>
          <p className="text-xs text-muted-foreground mt-1 max-w-xl">
            Invite sends a real email. Choose Owner, View, or Editor. Members must accept the invite link to activate access.
          </p>
        </div>
        {selectedIds.size > 0 && canManage && (
          <AdminConfirmButton
            label={`Delete ${selectedIds.size} selected`}
            title="Delete selected admins?"
            description="They will lose admin panel access immediately."
            confirmLabel="Delete"
            className="h-9 px-3 rounded-lg border border-red-500/30 text-red-400 text-xs font-semibold"
            onConfirm={handleBulkDelete}
          />
        )}
      </div>

      <form onSubmit={handleInvite} className="px-4 py-4 border-b border-border/50 grid gap-3 md:grid-cols-[1fr_1fr_160px_auto]">
        <div>
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            disabled={!canManage || invite.isPending}
            className="mt-1 w-full h-9 rounded-lg bg-secondary border border-border px-3 text-sm"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Name (optional)</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Display name"
            disabled={!canManage || invite.isPending}
            className="mt-1 w-full h-9 rounded-lg bg-secondary border border-border px-3 text-sm"
          />
        </div>
        <div>
          <label className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Access</label>
          <select
            value={accessRole}
            onChange={(e) => setAccessRole(e.target.value)}
            disabled={!canManage || invite.isPending}
            className="mt-1 w-full h-9 rounded-lg bg-secondary border border-border px-2 text-sm"
          >
            {roles.map((role) => (
              <option key={role.value} value={role.value}>{role.label}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={!canManage || invite.isPending || !email.trim()}
            className="h-9 w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary text-white text-xs font-semibold px-3 disabled:opacity-40"
          >
            <MailPlus className="w-3.5 h-3.5" />
            {invite.isPending ? 'Sending…' : 'Send invite'}
          </button>
        </div>
      </form>

      {!canManage && (
        <p className="px-4 py-2 text-xs text-amber-300 bg-amber-500/10 border-b border-amber-500/20">
          View-only: only Owners can invite or delete admins. Ask an Owner to upgrade your access role.
        </p>
      )}

      {canManage && meError && (
        <p className="px-4 py-2 text-xs text-amber-300 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-3">
          <span>Couldn&apos;t load team. Retry.</span>
          <button
            type="button"
            onClick={() => {
              console.warn('[admin] team load failed', meLoadErrorStatus, meLoadErrorMessage, meLoadError);
              refetch();
            }}
            className="text-xs font-semibold text-primary shrink-0"
          >
            Retry
          </button>
        </p>
      )}

      <div className="px-4 py-3 grid sm:grid-cols-3 gap-2 border-b border-border/40">
        {roles.map((role) => (
          <div key={role.value} className="rounded-lg border border-border/40 bg-secondary/20 px-3 py-2">
            <AccessRoleBadge role={role.value} label={role.label} />
            <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">{role.description}</p>
          </div>
        ))}
      </div>

      {isError && (
        <div className="px-4 py-3 text-sm text-destructive border-b border-border/40 flex items-center justify-between gap-3">
          <span>Couldn&apos;t load team. Retry.</span>
          <button
            type="button"
            onClick={() => {
              console.warn('[admin] listTeam failed', error);
              refetch();
            }}
            className="text-xs font-semibold text-primary shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <AdminTableShell>
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 w-10">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={members.length > 0 && selectedIds.size === members.length}
                  onChange={toggleSelectAll}
                  disabled={!canManage}
                />
              </th>
              <th className="text-left px-4 py-3">Member</th>
              <th className="text-left px-4 py-3">Access</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Invited</th>
              <th className="text-left px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-muted-foreground">Loading team…</td>
              </tr>
            )}
            {!isLoading && members.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6">
                  <AdminEmptyState title="No admin members yet" description="Invite someone with Owner, View, or Editor access." />
                </td>
              </tr>
            )}
            {members.map((member) => {
              const isSelf = normalizeEmail(member.email) === currentEmail;
              return (
                <tr key={member.id} className="hover:bg-secondary/20">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(member.id)}
                      onChange={() => toggleSelect(member.id)}
                      disabled={!canManage}
                      aria-label={`Select ${member.name}`}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {member.name}
                      {isSelf ? <span className="text-[10px] text-muted-foreground ml-1.5">you</span> : null}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{member.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={member.accessRole}
                      onChange={(e) => handleRoleChange(member.id, e.target.value)}
                      disabled={!canManage || updateRole.isPending}
                      className="h-8 rounded-md bg-secondary border border-border px-2 text-xs"
                    >
                      {roles.map((role) => (
                        <option key={role.value} value={role.value}>{role.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={member.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                    {member.invitedAt ? format(new Date(member.invitedAt), 'MMM d, yyyy') : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <AdminConfirmButton
                      label="Delete"
                      title={`Remove ${member.name}?`}
                      description="They will lose access to the admin panel."
                      confirmLabel="Delete"
                      className="text-[11px] font-semibold text-red-400 hover:underline disabled:opacity-40"
                      onConfirm={() => handleDelete(member.id)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </AdminTableShell>
    </section>
  );
}
