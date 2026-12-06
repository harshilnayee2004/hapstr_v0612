import { base44 } from '@/api/base44Client';
import { buildInviteMessage, buildInviteUrl } from '@/lib/inviteShare';

export default async function prepareOpenHouseInvitation({ openHouse, showcase, user, buyerName, name, channel, phone }) {
  const token = crypto.randomUUID();
  const inviterName = buyerName || user?.full_name || 'A home buyer';
  const url = showcase?.share_token ? buildInviteUrl(showcase.share_token, token)
    : `${window.location.origin}/open-house/${openHouse?.share_token || ''}`;
  if (showcase?.id) {
    await base44.entities.ClassicWorkspaceInvite.create({
      showcase_id: showcase.id, inviter_id: user?.id || '', inviter_name: inviterName,
      invitee_email: channel === 'sms' ? `${phone.replace(/[^0-9]/g, '')}@share.pending` : `${channel}.${token}@share.pending`,
      invitee_name: name, role: 'Family Member', invite_token: token, status: 'pending',
    });
  }
  return {
    url, inviterName,
    subject: `Home tour invite: ${showcase?.address || showcase?.title || openHouse?.title || 'this home'}`,
    message: buildInviteMessage({ showcase: showcase || openHouse, role: 'Family Member', inviterName, inviteUrl: url, inviteeName: name }),
  };
}