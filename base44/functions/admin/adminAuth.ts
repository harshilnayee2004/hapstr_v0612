import { listAllTeamMembers } from './teamQuery.ts';

export const PLATFORM_ADMIN_EMAIL = 'hapstrca@gmail.com';
export const PLATFORM_ADMIN_EMAILS = [
  PLATFORM_ADMIN_EMAIL,
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());
export const ACCESS_ROLES = ['owner', 'editor', 'view'] as const;

export function normalizeEmail(email: unknown) {
  return String(email || '').trim().toLowerCase();
}

export function isPlatformAdmin(user: { role?: string; email?: string } | null | undefined) {
  if (!user) return false;
  if (PLATFORM_ADMIN_EMAILS.includes(normalizeEmail(user.email))) return true;
  return user.role === 'admin';
}

export function requirePlatformAdmin(user: { role?: string; email?: string } | null | undefined) {
  if (!isPlatformAdmin(user)) {
    throw new Error('Admin access required');
  }
}

export function assertAccessRole(role: unknown) {
  if (!ACCESS_ROLES.includes(role as typeof ACCESS_ROLES[number])) {
    throw new Error('Access role must be owner, editor, or view');
  }
}

export async function listActiveTeam(svc: { entities: { AdminTeamMember: { list: Function; filter: Function } } }) {
  const rows = await listAllTeamMembers(svc);
  return (rows || []).filter((m: { status?: string }) => m.status !== 'deleted');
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
  svc: {
    entities: {
      AdminTeamMember: {
        filter: Function;
        create: Function;
      };
    };
  },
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

export async function requireTeamAccess(
  user: { role?: string; email?: string } | null | undefined,
  svc: { entities: { AdminTeamMember: { filter: Function; create: Function } } },
) {
  if (!user) throw new Error('Unauthorized');
  await ensurePlatformOwner(svc);
  if (isPlatformAdmin(user)) return { accessRole: 'owner' as const, member: null };

  const member = await findTeamMemberByEmail(svc, user.email || '');
  if (!member || member.status === 'deleted' || member.status === 'suspended') {
    throw new Error('Admin access required');
  }
  if (member.status === 'invited') {
    throw new Error('Accept your admin invite to continue');
  }
  return { accessRole: member.access_role as 'owner' | 'editor' | 'view', member };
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

export function frontendOrigin(req: Request) {
  const fromEnv = Deno.env.get('APP_FRONTEND_URL');
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const origin = req.headers.get('origin');
  if (origin) return origin.replace(/\/$/, '');
  const referer = req.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      /* ignore */
    }
  }
  return 'https://hapstr.com';
}
