import { base44 } from '@/api/base44Client';
import { ensureGuestClaim } from '@/lib/guestClaim';
import { clearStoredAlbum } from '@/lib/openHouseNavigation';
import { removeOpenHouseTour } from '@/lib/openHouseBuyer';

export default async function deleteTourFolder(tour, user) {
  let houseId = tour.open_house_id;
  if (!houseId) {
    const page = await base44.entities.OpenHouse.filter({ share_token: tour.open_house_token }, { limit: 1 });
    houseId = page.items[0]?.id;
  }
  if (houseId) {
    const { data } = await base44.functions.invoke('deleteTourFolder', {
      open_house_id: houseId,
      album_id: tour.album_id || undefined,
      claim_token: ensureGuestClaim(),
    });
    if (data?.error || !data?.deleted) throw new Error(data?.error || 'Could not delete folder');
    clearStoredAlbum(houseId, tour.album_id);
  }
  if (!tour.album_id) await removeOpenHouseTour(user, tour.open_house_token);
}