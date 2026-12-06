export function normalizeEmail(email: unknown) {
  return String(email || '').trim().toLowerCase();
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