import { getDemoRealtorForShowcase } from '@/data/demoBuyerIntelligence';

export function mentionTokenFromName(name) {
  if (!name) return '';
  return name.trim().split(/\s+/)[0].replace(/[^\w]/g, '') || '';
}

export function mentionTokenFromEmail(email) {
  if (!email?.includes('@')) return '';
  return mentionTokenFromName(email.split('@')[0].split(/[._-]/)[0]);
}

export function formatInviteRole(invite) {
  if (invite?.role === 'Other' && invite?.custom_role) return invite.custom_role;
  return invite?.role || 'Guest';
}

export function buildInviteRecipient(invite) {
  const label = invite.invitee_name || invite.invitee_email?.split('@')[0] || 'Guest';
  const mentionToken = mentionTokenFromName(label) || mentionTokenFromEmail(invite.invitee_email) || 'guest';
  return {
    id: `invite-${invite.id}`,
    type: 'invite',
    inviteId: invite.id,
    label,
    role: formatInviteRole(invite),
    mentionToken,
    mention: `@${mentionToken}`,
  };
}

function getShowcaseRealtorProfile(showcase) {
  if (!showcase?.id?.startsWith('demo-showcase')) return null;
  return getDemoRealtorForShowcase(showcase.id);
}

export function shouldShowRealtorRecipient(showcase) {
  if (!showcase) return false;
  if (showcase.created_by_id) return true;
  if (getShowcaseRealtorProfile(showcase)) return true;
  if (showcase.realtor_name) return true;
  if (showcase.created_by) return true;
  return false;
}

export function buildRealtorRecipient(showcase) {
  const demoRealtor = getShowcaseRealtorProfile(showcase);
  const label =
    demoRealtor?.name
    || showcase?.realtor_name
    || (typeof showcase?.created_by === 'string' && !showcase.created_by.includes('@') ? showcase.created_by : null)
    || mentionTokenFromName(showcase?.created_by)
    || 'Realtor';
  const mentionToken = demoRealtor || label.toLowerCase() === 'realtor'
    ? 'Realtor'
    : mentionTokenFromName(label) || 'Realtor';

  return {
    id: 'realtor',
    type: 'realtor',
    label: demoRealtor?.name || label,
    role: 'Seller Agent',
    mentionToken,
    mention: `@${mentionToken}`,
    photo: demoRealtor?.photo || showcase?.realtor_photo_url || '',
    realtorId: showcase?.created_by_id || demoRealtor?.email || '',
    email: demoRealtor?.email || showcase?.created_by || '',
  };
}

export function buildAllRecipient() {
  return {
    id: 'all',
    type: 'all',
    label: 'Everyone',
    role: 'All participants',
    mentionToken: 'All',
    mention: '@All',
  };
}

export function buildGeneralRecipient() {
  return {
    id: 'general',
    type: 'general',
    label: 'General Note',
    role: 'No specific recipient',
    mentionToken: null,
    mention: null,
  };
}

export function buildWorkspaceRecipients(showcase, invites = [], { includeRealtor = false } = {}) {
  const inviteRecipients = invites.map(buildInviteRecipient);
  const recipients = [...inviteRecipients];

  if (includeRealtor && shouldShowRealtorRecipient(showcase)) {
    recipients.push(buildRealtorRecipient(showcase));
  }

  if (inviteRecipients.length > 0) {
    recipients.push(buildAllRecipient());
  }

  recipients.push(buildGeneralRecipient());
  return recipients;
}

export function applyRecipientToContent(content, recipient) {
  const trimmed = (content || '').trim();
  if (!trimmed || !recipient?.mentionToken) return trimmed;

  const mention = `@${recipient.mentionToken}`;
  const pattern = new RegExp(`^${mention}\\b`, 'i');
  if (pattern.test(trimmed)) return trimmed;
  return `${mention} ${trimmed}`;
}

export function recipientMentions(recipient) {
  if (!recipient || recipient.type === 'general') return [];
  return [recipient.mentionToken];
}

export function shouldNotifyRealtor(recipient) {
  return recipient?.type === 'realtor' || recipient?.mentionToken?.toLowerCase() === 'realtor';
}