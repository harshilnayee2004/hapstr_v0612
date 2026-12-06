import { buyerViewUrl } from '@/lib/buyerViewNavigation';

export function buildInviteUrl(shareToken, inviteToken) {
  const base = buyerViewUrl(shareToken);
  if (!base) return '';
  const url = new URL(base);
  url.searchParams.set('invite', inviteToken);
  return url.toString();
}

export function buildInviteMessage({
  showcase,
  role,
  inviterName = 'Someone',
  inviteUrl,
  inviteeName = '',
}) {
  const property = showcase?.address || showcase?.title || 'this property';
  const greeting = inviteeName ? `Hi ${inviteeName},\n\n` : '';
  return `${greeting}${inviterName} invited you to the Family Workspace for ${property} as ${role}.\n\nJoin here:\n${inviteUrl}`;
}

export function shareChannelAction(channelId, { subject, message, url }) {
  const encodedMessage = encodeURIComponent(message);
  const encodedUrl = encodeURIComponent(url);
  const encodedSubject = encodeURIComponent(subject);

  switch (channelId) {
    case 'airdrop':
    case 'more':
      if (navigator.share) {
        return navigator.share({ title: subject, text: message, url });
      }
      return navigator.clipboard.writeText(message);
    case 'imessage':
      window.location.href = `sms:&body=${encodedMessage}`;
      return Promise.resolve();
    case 'whatsapp':
      window.open(`https://wa.me/?text=${encodedMessage}`, '_blank', 'noopener,noreferrer');
      return Promise.resolve();
    case 'mail':
      window.location.href = `mailto:?subject=${encodedSubject}&body=${encodedMessage}`;
      return Promise.resolve();
    case 'instagram':
      return navigator.clipboard.writeText(message);
    case 'linkedin':
      window.open(
        `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
        '_blank',
        'noopener,noreferrer',
      );
      return Promise.resolve();
    case 'facebook':
      window.open(
        `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
        '_blank',
        'noopener,noreferrer',
      );
      return Promise.resolve();
    case 'copy':
      return navigator.clipboard.writeText(url);
    default:
      return navigator.clipboard.writeText(message);
  }
}

export const INVITE_SHARE_CHANNELS = [
  { id: 'airdrop', label: 'AirDrop', tone: 'from-sky-400 to-blue-500', glyph: '⇄' },
  { id: 'imessage', label: 'iMessage', tone: 'from-green-400 to-green-600', glyph: 'Msg' },
  { id: 'whatsapp', label: 'WhatsApp', tone: 'from-emerald-500 to-green-600', glyph: 'WA' },
  { id: 'mail', label: 'Mail', tone: 'from-blue-400 to-blue-600', glyph: 'Mail' },
  { id: 'instagram', label: 'Instagram', tone: 'from-pink-500 via-red-500 to-yellow-400', glyph: 'IG' },
  { id: 'linkedin', label: 'LinkedIn', tone: 'from-blue-600 to-blue-800', glyph: 'in' },
  { id: 'facebook', label: 'Facebook', tone: 'from-blue-500 to-indigo-600', glyph: 'f' },
  { id: 'copy', label: 'Copy Link', tone: 'from-slate-500 to-slate-700', glyph: 'Link' },
];
