import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { MailPlus, Shield, Users } from 'lucide-react';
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
  owner: 'bg-[#0F172A] text-white border-[#0F172A]',
  editor: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  view: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
};

function AccessRoleBadge({ role, label }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-semibold border capitalize ${ROLE_BADGE[role] || ROLE_BADGE.view}`}>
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
    <section className="adm-reveal rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1 overflow-hidden" aria-labelledby="admin-access-title">
      <div className="p-4 sm:p-6 border-b border-ds-divider flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 id="admin-access-title" className="text-[16px] font-semibold leading-6 text-ds-text-1 flex items-center gap-2">
            <Shield className="w-4 h-4 text-ds-text-2" aria-hidden />
            Admin access
          </h2>
          <p className="text-[14px] leading-5 text-ds-text-2 mt-1 max-w-xl">
            Invite sends a real email. Choose Owner, View, or Editor. Members must accept the invite link to activate access.
          </p>
        </div>
        {selectedIds.size > 0 && canManage && (
          <AdminConfirmButton
            label={`Delete ${selectedIds.size} selected`}
            title="Delete selected admins?"
            description="They will lose admin panel access immediately."
            confirmLabel="Delete"
            className="adm-btn adm-btn-sm adm-btn-danger"
            onConfirm={handleBulkDelete}
          />
        )}
      </div>

      <form onSubmit={handleInvite} className="p-4 sm:p-6 border-b border-ds-divider grid gap-4 md:grid-cols-[1fr_1fr_160px_auto]">
        <div>
          <label className="block text-[12px] font-semibold text-ds-text-2">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            disabled={!canManage || invite.isPending}
            className="adm-input mt-2"
          />
        </div>
        <div>
          <label className="block text-[12px] font-semibold text-ds-text-2">Name (optional)</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Display name"
            disabled={!canManage || invite.isPending}
            className="adm-input mt-2"
          />
        </div>
        <div>
          <label className="block text-[12px] font-semibold text-ds-text-2">Access</label>
          <select
            value={accessRole}
            onChange={(e) => setAccessRole(e.target.value)}
            disabled={!canManage || invite.isPending}
            className="adm-input mt-2"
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
            className="adm-btn adm-btn-primary adm-press w-full"
          >
            <MailPlus className="w-4 h-4" aria-hidden />
            {invite.isPending ? 'Sending…' : 'Send invite'}
          </button>
        </div>
      </form>

      {!canManage && (
        <p role="status" className="px-4 sm:px-6 py-3 text-[14px] leading-5 text-[#92400E] bg-[#FFFBEB] border-b border-[#FDE68A]">
          You have view-only access. Only Owners can invite or remove admins — ask an Owner to upgrade you.
        </p>
      )}

      {canManage && meError && (
        <p role="alert" className="px-4 sm:px-6 py-3 text-[14px] leading-5 text-[#92400E] bg-[#FFFBEB] border-b border-[#FDE68A] flex items-center justify-between gap-3">
          <span>Couldn&apos;t confirm your access level.</span>
          <button
            type="button"
            onClick={() => {
              console.warn('[admin] team load failed', meLoadErrorStatus, meLoadErrorMessage, meLoadError);
              refetch();
            }}
            className="adm-btn adm-btn-sm adm-press shrink-0"
          >
            Retry
          </button>
        </p>
      )}

      <div className="px-4 sm:px-6 py-4 grid sm:grid-cols-3 gap-4 border-b border-ds-divider bg-[#F8FAFC]">
        {roles.map((role) => (
          <div key={role.value} className="min-w-0">
            <AccessRoleBadge role={role.value} label={role.label} />
            <p className="text-[12px] text-ds-text-2 mt-2 leading-4">{role.description}</p>
          </div>
        ))}
      </div>

      {isError && (
        <div role="alert" className="px-4 sm:px-6 py-3 text-[14px] leading-5 text-[#991B1B] bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between gap-3">
          <span>Couldn&apos;t load the admin team.</span>
          <button
            type="button"
            onClick={() => {
              console.warn('[admin] listTeam failed', error);
              refetch();
            }}
            className="adm-btn adm-btn-sm adm-press shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {isError ? null : (
      <AdminTableShell flush>
        <table className="w-full">
          <thead>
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
                <td colSpan={6} className="px-4 py-6 text-[14px] text-ds-text-2" role="status">Loading team…</td>
              </tr>
            )}
            {!isLoading && !isError && members.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6">
                  <AdminEmptyState compact icon={Users} title="No admins yet" description="Invite a teammate above with Owner, Editor or View access." />
                </td>
              </tr>
            )}
            {members.map((member) => {
              const isSelf = normalizeEmail(member.email) === currentEmail;
              return (
                <tr key={member.id}>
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
                    <p className="font-semibold text-ds-text-1">
                      {member.name}
                      {isSelf ? <span className="ml-2 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[12px] font-medium text-ds-text-2">You</span> : null}
                    </p>
                    <p className="text-[12px] text-ds-text-3">{member.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={member.accessRole}
                      onChange={(e) => handleRoleChange(member.id, e.target.value)}
                      disabled={!canManage || updateRole.isPending}
                      className="adm-input h-8 w-auto text-[12px]"
                    >
                      {roles.map((role) => (
                        <option key={role.value} value={role.value}>{role.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={member.status} />
                  </td>
                  <td className="px-4 py-3 text-[12px] text-ds-text-2 whitespace-nowrap">
                    {member.invitedAt ? format(new Date(member.invitedAt), 'MMM d, yyyy') : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <AdminConfirmButton
                      label="Delete"
                      title={`Remove ${member.name}?`}
                      description="They will lose access to the admin panel."
                      confirmLabel="Delete"
                      className="adm-btn adm-btn-sm adm-btn-danger"
                      onConfirm={() => handleDelete(member.id)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </AdminTableShell>
      )}
    </section>
  );
}
