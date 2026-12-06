export const PLATFORM_ADMIN_EMAIL = 'hapstrca@gmail.com';
export const PLATFORM_ADMIN_EMAILS = [
  PLATFORM_ADMIN_EMAIL,
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());

export function normalizeEmail(email: unknown) {
  return String(email || '').trim().toLowerCase();
}

export function isPlatformAdmin(user: { role?: string; email?: string } | null | undefined) {
  if (!user) return false;
  if (PLATFORM_ADMIN_EMAILS.includes(normalizeEmail(user.email))) return true;
  return user.role === 'admin';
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