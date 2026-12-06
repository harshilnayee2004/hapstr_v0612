import { base44 } from '@/api/base44Client';
import { getGuestClaimToken } from '@/lib/guestClaim';

export default async function prepareTourItemInvitation({ item, albumAccessToken, name, buyerName, user }) {
  const { data } = await base44.functions.invoke('tourItemInvite', {
    action: 'create', item_id: item.id, album_token: albumAccessToken,
    claim_token: getGuestClaimToken(), name,
  });
  if (data.error) throw new Error(data.error);
  const url = new URL(`/shared-tour-item/${data.token}`, window.location.origin).toString();
  const kind = !item.image_url && !item.file_uri ? 'note' : item.media_type === 'video' ? 'video' : 'photo';
  const inviterName = buyerName || user?.full_name || 'A home buyer';
  return { url, inviterName, subject: `View a shared tour ${kind}`,
    message: `Hi ${name}, ${inviterName} invited you to view a tour ${kind}. Sign in to see only this item: ${url}` };
}