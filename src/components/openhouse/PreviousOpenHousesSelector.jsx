import { ImageIcon, Video, MapPin } from 'lucide-react';
import TourFolderCard from '@/components/openhouse/TourFolderCard';
import DeleteTourFolderButton from '@/components/openhouse/DeleteTourFolderButton';
import InviteTourFolderButton from '@/components/openhouse/InviteTourFolderButton';
import FolderMessageButton from '@/components/openhouse/FolderMessageButton';

function formatSpecs(tour) {
  const parts = [];
  if (tour.price) parts.push(tour.price);
  const bedBath = [
    tour.beds != null ? `${tour.beds} bd` : null,
    tour.baths != null ? `${tour.baths} ba` : null,
  ].filter(Boolean).join(' · ');
  if (bedBath) parts.push(bedBath);
  if (tour.sqft != null) parts.push(`${tour.sqft.toLocaleString()} sqft`);
  return parts;
}

/**
 * Scrollable list of open houses the buyer has toured before.
 * Each tour is an album entry — it always appears, even when empty
 * (no photos/videos). Selecting one opens that tour's album.
 *
 * @param {{
 *   tours: Array<object>,
 *   selectedId?: string | null,
 *   onSelect: (tour: object) => void,
 * }} props
 */
export default function PreviousOpenHousesSelector({ tours = [], selectedId = null, onSelect, onDelete }) {
  if (!tours.length) {
    return (
      <p className="px-1 py-3 text-xs text-[#8A847C]">
        No previous open houses yet. Tour a home to see it here.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {tours.map((tour, index) => {
        const id = tour.album_id || tour.id || tour.showcase_id;
        const isSelected = id === selectedId;
        const address = tour.address?.trim() || '';
        const title = address || (tour.title && !/sample home/i.test(tour.title) ? tour.title : 'Open house');
        const thumb = tour.thumbnail_url || '';
        const visits = tour.visit_count || 1;
        const specs = formatSpecs(tour);
        const photoCount = tour.photo_count || 0;
        const videoCount = tour.video_count || 0;
        const hasMedia = photoCount > 0 || videoCount > 0;

        return (
          <div key={tour.id || id} className="mx-auto w-full max-w-[330px]">
            <TourFolderCard number={tours.length - index} title={title} selected={isSelected} onClick={() => onSelect(tour)}>
              {address ? <p className="mt-1 flex items-center gap-1 text-[11px] text-folder-label/60"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{address}</span></p> : null}
              {specs.length ? <p className="mt-1 truncate text-[11px] text-folder-label/60">{specs.join(' · ')}</p> : null}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-folder-label/10 pt-2 text-[10px] text-folder-label/60">
                <span className="inline-flex items-center gap-2">
                  {hasMedia ? <>
                    {photoCount > 0 && <span className="inline-flex items-center gap-1"><ImageIcon className="h-3 w-3" />{photoCount}</span>}
                    {videoCount > 0 && <span className="inline-flex items-center gap-1"><Video className="h-3 w-3" />{videoCount}</span>}
                  </> : 'Empty album'}
                  <span>· {visits} visit{visits !== 1 ? 's' : ''}</span>
                </span>
                {tour.last_visited_at ? <span>{new Date(tour.last_visited_at).toLocaleDateString()}</span> : null}
              </div>
            </TourFolderCard>
            <div className="mt-2 flex items-center gap-2">
              <FolderMessageButton tour={tour} />
              <InviteTourFolderButton tour={tour} />
              {onDelete ? <DeleteTourFolderButton tour={tour} onDelete={onDelete} /> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}