const PLATFORM_ADMIN_EMAILS = [
  'hapstrca@gmail.com',
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());

function normalizeEmail(email: unknown) {
  return String(email || '').trim().toLowerCase();
}

export function isPlatformAdmin(user: { role?: string; email?: string } | null | undefined) {
  if (!user) return false;
  if (PLATFORM_ADMIN_EMAILS.includes(normalizeEmail(user.email))) return true;
  return user.role === 'admin';
}

/** @deprecated Use requireFeedbackAdmin — kept for older call sites. */
export function isAdmin(user: { role?: string; email?: string } | null | undefined) {
  return isPlatformAdmin(user);
}

/** @deprecated Use requireFeedbackAdmin */
export function requireAdmin(user: { role?: string; email?: string } | null | undefined) {
  if (!isPlatformAdmin(user)) {
    throw new Error('Admin access required');
  }
}

/**
 * Match Admin Dashboard access: platform owner OR active AdminTeamMember.
 * Feedback UI is behind AdminRoute (team access), so APIs must accept the same identities.
 */
export async function requireFeedbackAdmin(
  user: { role?: string; email?: string; id?: string } | null | undefined,
  svc: { entities: { AdminTeamMember: { filter: Function } } },
) {
  if (!user) throw new Error('Unauthorized');
  if (isPlatformAdmin(user)) {
    return { accessRole: 'owner' as const, member: null };
  }

  const email = normalizeEmail(user.email);
  if (!email) throw new Error('Admin access required');

  const rows = await svc.entities.AdminTeamMember.filter({ email }, '-created_date', 10);
  const member = (rows || []).find((m: { status?: string }) => m.status === 'active') || null;
  if (!member) {
    throw new Error('Admin access required');
  }
  return {
    accessRole: (member.access_role as 'owner' | 'editor' | 'view') || 'view',
    member,
  };
}

export function feedbackAdminErrorStatus(message: string) {
  if (message === 'Unauthorized') return 401;
  if (
    message === 'Admin access required'
    || message.includes('Accept your admin invite')
  ) {
    return 403;
  }
  return 500;
}
