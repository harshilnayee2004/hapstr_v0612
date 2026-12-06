import { useEffect, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Loader2, MapPin, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { isRealtorMirror } from '@/lib/realtorMediaMirror';

/**
 * Buyer-taken open-house tour photos, shown in the Buyer View Photos tab BELOW
 * the realtor's listing photos. The viewer sees their own private tour photos
 * plus any tour photos a buyer has shared (public). Click a photo to open a
 * lightbox; "Pin & discuss" drops a pin on it so the family can talk about it.
 */
export default function OpenHouseTourPhotos({ showcase, currentUser, onPinPhoto }) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!showcase?.id || String(showcase.id).startsWith('demo-showcase')) {
      setPhotos([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    base44.functions
      .invoke('openhouse/listShowcasePhotos', { showcase_id: showcase.id })
      .then((res) => {
        if (cancelled) return;
        const data = res?.data || res;
        setPhotos(Array.isArray(data?.photos)
          ? data.photos.filter((p) => p.image_url && !isRealtorMirror(p))
          : []);
      })
      .catch(() => {
        if (!cancelled) setPhotos([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showcase?.id]);

  if (loading) {
    return (
      <div className="p-4 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!photos.length) return null;

  const current = lightboxIndex != null ? photos[lightboxIndex] : null;
  const isOwn = (p) => Boolean(currentUser?.id && p.buyer_name && p.visibility !== 'public');

  return (
    <div className="border-t border-border/40">
      <div className="p-4 pb-2">
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <Camera className="w-4 h-4 text-primary" />
          Photos from your tour
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {photos.length} photo{photos.length === 1 ? '' : 's'} captured at the open house
        </p>
      </div>

      <div className="px-4 pb-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setLightboxIndex(index)}
            className="group relative aspect-square rounded-xl overflow-hidden border border-border/60 bg-secondary hover:ring-2 hover:ring-primary/25 transition-all"
          >
            <img
              src={photo.image_url}
              alt={photo.caption || 'Tour photo'}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-black/55 text-white text-[9px] font-semibold backdrop-blur">
              {isOwn(photo) ? 'You' : photo.buyer_name || 'Buyer'}
            </span>
          </button>
        ))}
      </div>

      {current && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white hover:bg-black/70"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIndex(null);
            }}
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
          {lightboxIndex > 0 && (
            <button
              type="button"
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex(lightboxIndex - 1);
              }}
              aria-label="Previous"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          {lightboxIndex < photos.length - 1 && (
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex(lightboxIndex + 1);
              }}
              aria-label="Next"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}
          <div className="max-w-3xl max-h-[85vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            {current.media_type === 'video' ? (
              <video src={current.image_url} controls playsInline className="max-h-[70vh] rounded-lg" />
            ) : (
              <img
                src={current.image_url}
                alt={current.caption || 'Tour photo'}
                className="max-h-[70vh] rounded-lg object-contain"
              />
            )}
            {current.caption && (
              <p className="text-sm text-white/90 mt-3 text-center max-w-xl">{current.caption}</p>
            )}
            {onPinPhoto && (
              <button
                type="button"
                onClick={() => {
                  const photo = {
                    id: current.id,
                    image_url: current.image_url,
                    title: current.caption || 'Tour photo',
                    room: 'general',
                  };
                  setLightboxIndex(null);
                  onPinPhoto(photo);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary text-white px-4 py-2 text-sm font-semibold hover:bg-primary/90"
              >
                <MapPin className="w-4 h-4" />
                Pin & discuss
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}