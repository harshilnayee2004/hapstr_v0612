import { base44 } from '@/api/base44Client';

function adminTeamError(err, fallback = 'Request failed') {
  const status = err?.response?.status;
  const message = err?.response?.data?.error || err?.message || fallback;
  const wrapped = new Error(message);
  wrapped.status = status;
  wrapped.response = err?.response;
  return wrapped;
}

async function invoke(name, payload = {}) {
  try {
    const res = await base44.functions.invoke(name, payload);
    return res.data;
  } catch (err) {
    throw adminTeamError(err, `Failed to call ${name}`);
  }
}

export async function getAdminMe() {
  return invoke('admin/me');
}

export async function listAdminTeam() {
  const data = await invoke('admin/listTeam');
  return data?.members || [];
}

export async function inviteAdmin(payload) {
  const data = await invoke('admin/invite', {
    email: payload.email,
    name: payload.name || '',
    accessRole: payload.accessRole || 'view',
  });
  return data?.member;
}

export async function updateAdminAccessRole(id, accessRole) {
  const data = await invoke('admin/updateAccessRole', { id, accessRole });
  return data?.member;
}

export async function deleteAdminMember(id) {
  return invoke('admin/deleteMember', { id });
}

export async function acceptAdminInvite(token) {
  const data = await invoke('admin/acceptInvite', { token });
  return data?.member;
}
