import { base44 } from '@/api/base44Client';
import { getGuestClaimToken } from '@/lib/guestClaim';

export default async function folderChatApi(albumId, payload = {}) {
  const { data } = await base44.functions.invoke('tourFolderChat', {
    album_id: albumId, claim_token: getGuestClaimToken(), ...payload,
  });
  if (data.error) throw new Error(data.error);
  return data;
}