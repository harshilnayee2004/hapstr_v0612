import { useEffect, useState } from 'react';
import { loadPropertyPhotos } from '@/lib/propertyPhotos';
import { roomLabel } from '@/lib/roomLabels';

/** Horizontal photo strip for property cards and drawers. */
export default function PropertyPhotoStrip({ showcase, variant = 'dark', max = 6 }) {
  const [photos, setPhotos] = useState([]);

  useEffect(() => {
    loadPropertyPhotos(showcase).then((data) => setPhotos(data.slice(0, max)));
  }, [showcase?.id, max]);

  if (photos.length === 0 && showcase?.thumbnail_url) {
    return (
      <div className={`rounded-xl overflow-hidden mb-2.5 ${variant === 'dark' ? '' : 'border border-border'}`}>
        <img src={showcase.thumbnail_url} alt="" className="w-full h-24 object-cover" />
      </div>
    );
  }

  if (photos.length === 0) return null;

  const isDark = variant === 'dark';

  return (
    <div className="flex gap-2 overflow-x-auto mb-2.5 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {photos.map((photo) => (
        <div
          key={photo.id}
          className={`relative shrink-0 w-24 h-16 rounded-lg overflow-hidden ${
            isDark ? 'ring-1 ring-white/15' : 'border border-border'
          }`}
        >
          <img src={photo.image_url} alt={photo.title} className="w-full h-full object-cover" loading="lazy" />
          <span
            className={`absolute bottom-0 left-0 right-0 px-1 py-0.5 text-[8px] font-semibold truncate ${
              isDark ? 'bg-black/60 text-white' : 'bg-black/50 text-white'
            }`}
          >
            {roomLabel(photo.room)}
          </span>
        </div>
      ))}
    </div>
  );
}
