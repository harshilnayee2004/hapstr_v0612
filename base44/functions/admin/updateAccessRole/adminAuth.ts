export const PLATFORM_ADMIN_EMAIL = 'hapstrca@gmail.com';
export const ACCESS_ROLES = ['owner', 'editor', 'view'] as const;

export function normalizeEmail(email: unknown) {
  return String(email || '').trim().toLowerCase();
}

export function assertAccessRole(role: unknown) {
  if (!ACCESS_ROLES.includes(role as typeof ACCESS_ROLES[number])) {
    throw new Error('Access role must be owner, editor, or view');
  }
}

export async function listActiveTeam(svc: { entities: { AdminTeamMember: { list: Function; filter: Function } } }) {
  const sorts = ['-created_date', '-invited_at', '-updated_date'] as const;
  let lastError: unknown = null;
  for (const sort of sorts) {
    try {
      const rows = await svc.entities.AdminTeamMember.list(sort, 200);
      if (Array.isArray(rows)) return rows.filter((m: { status?: string }) => m.status !== 'deleted');
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) throw lastError instanceof Error ? lastError : new Error('Failed to load AdminTeamMember');
  return [];
}

export async function findTeamMemberByEmail(
  svc: { entities: { AdminTeamMember: { filter: Function } } },
  email: string,
) {
  const normalized = normalizeEmail(email);
  const rows = await svc.entities.AdminTeamMember.filter({ email: normalized }, '-created_date', 10);
  return (rows || []).find((m: { status?: string }) => m.status !== 'deleted') || null;
}

export async function ensurePlatformOwner(
  svc: { entities: { AdminTeamMember: { filter: Function; create: Function } } },
) {
  const existing = await findTeamMemberByEmail(svc, PLATFORM_ADMIN_EMAIL);
  if (existing) return existing;
  const now = new Date().toISOString();
  return svc.entities.AdminTeamMember.create({
    email: PLATFORM_ADMIN_EMAIL,
    name: 'Kai-Yin Lin',
    access_role: 'owner',
    status: 'active',
    invited_at: now,
    accepted_at: now,
    last_active_at: now,
  });
}

export async function requireTeamOwner(
  user: { role?: string; email?: string; id?: string } | null | undefined,
  svc: { entities: { AdminTeamMember: { filter: Function; create: Function } } },
) {
  if (!user) throw new Error('Unauthorized');
  await ensurePlatformOwner(svc);
  if (PLATFORM_ADMIN_EMAILS.includes(normalizeEmail(user.email))) return;

  const member = await findTeamMemberByEmail(svc, user.email || '');
  if (!member || member.status === 'deleted') {
    throw new Error('Admin access required');
  }
  if (member.status === 'invited') {
    throw new Error('Accept your admin invite before managing the team');
  }
  if (member.access_role !== 'owner') {
    throw new Error('Owner access required');
  }
}

export function mapMember(member: Record<string, unknown>) {
  if (!member) return null;
  return {
    id: member.id,
    name: member.name || '',
    email: member.email || '',
    accessRole: member.access_role || 'view',
    status: member.status || 'invited',
    invitedAt: member.invited_at || member.created_date || null,
    acceptedAt: member.accepted_at || null,
    lastActiveAt: member.last_active_at || null,
    inviteToken: member.invite_token || null,
  };
}
