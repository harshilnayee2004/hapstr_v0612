import { MapPin } from 'lucide-react';
import { pinAvatarColor } from '@/lib/workspacePins';

/** Thumbnail of a photo pin in discussion feeds. */
export default function PhotoPinDiscussionPreview({ pin, className = '' }) {
  if (pin?.pin_context !== 'photo' || !pin.image_url) return null;

  const x = (pin.pin_photo_x ?? 0.5) * 100;
  const y = (pin.pin_photo_y ?? 0.5) * 100;

  return (
    <div className={`relative mt-2 rounded-xl overflow-hidden border border-border/50 bg-secondary aspect-[16/10] max-h-28 ${className}`}>
      <img src={pin.image_url} alt="" className="w-full h-full object-cover" />
      <span
        className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md"
        style={{
          left: `${x}%`,
          top: `${y}%`,
          backgroundColor: pinAvatarColor(pin.author_name),
        }}
      />
      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/55 text-white text-[9px] font-bold backdrop-blur">
        <MapPin className="w-2.5 h-2.5" />
        Photo
      </span>
    </div>
  );
}
