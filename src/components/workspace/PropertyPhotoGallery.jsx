import { useEffect, useMemo, useState } from 'react';
import * as LucideIcons from 'lucide-react';
import { ImageIcon, Loader2, MapPin } from 'lucide-react';
import { galleryPhotoSrc, loadPropertyPhotos } from '@/lib/propertyPhotos';
import { ROOM_OPTIONS, roomLabel } from '@/lib/roomLabels';
import { pinsForPhoto } from '@/lib/workspacePins';
import PropertyPhotoLightbox from '@/components/workspace/PropertyPhotoLightbox';

export default function PropertyPhotoGallery({
  showcase,
  compact = false,
  selectedRoom = null,
  onSelectRoom,
  onPinPhoto,
  photoPins = [],
  currentUser,
  photoPinSession = null,
  showRecipientMenu = false,
  onCloseRecipientMenu,
  invites = [],
  onRecipientSelect,
  onInvite,
}) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(selectedRoom || 'all');
  const [lightboxIndex, setLightboxIndex] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadPropertyPhotos(showcase).then((data) => {
      if (!cancelled) {
        setPhotos(data.filter((photo) => photo.type !== 'ai_generated'));
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [showcase?.id]);

  useEffect(() => {
    if (selectedRoom) setFilter(selectedRoom);
  }, [selectedRoom]);

  const availableRooms = useMemo(() => {
    const keys = new Set(photos.map((photo) => photo.room).filter(Boolean));
    return ROOM_OPTIONS.filter((room) => keys.has(room.attachment));
  }, [photos]);

  const filtered = useMemo(() => {
    if (filter === 'all') return photos;
    return photos.filter((photo) => photo.room === filter);
  }, [photos, filter]);

  const pinCountByPhoto = useMemo(() => {
    const counts = new Map();
    photoPins.forEach((pin) => {
      if (!pin.photo_id) return;
      counts.set(pin.photo_id, (counts.get(pin.photo_id) || 0) + 1);
    });
    return counts;
  }, [photoPins]);

  const handleFilter = (roomKey) => {
    setFilter(roomKey);
    onSelectRoom?.(roomKey === 'all' ? null : roomKey);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="text-center py-10 px-4">
        <ImageIcon className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
        <p className="text-sm text-muted-foreground">No photos yet for this listing.</p>
      </div>
    );
  }

  return (
    <>
      <div className={compact ? 'space-y-3' : 'p-4 space-y-4'}>
        {!compact && (
          <div>
            <p className="text-sm font-semibold text-foreground">Property photos</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {photos.length} listing {photos.length === 1 ? 'photo' : 'photos'}
            </p>
          </div>
        )}

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          <button
            type="button"
            onClick={() => handleFilter('all')}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
              filter === 'all' ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'
            }`}
          >
            All
          </button>
          {availableRooms.map((room) => {
            const RoomIcon = LucideIcons[room.icon];
            return (
            <button
              key={room.attachment}
              type="button"
              onClick={() => handleFilter(room.attachment)}
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                filter === room.attachment ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              {RoomIcon ? <RoomIcon className="w-3 h-3 shrink-0 opacity-80" /> : null}
              {room.label}
            </button>
            );
          })}
        </div>

        <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {filtered.map((photo, index) => {
            const pinCount = pinCountByPhoto.get(photo.id) || 0;
            const pinsOnPhoto = pinsForPhoto(photoPins, photo.id);
            const src = galleryPhotoSrc(photo.image_url || photo.url);

            return (
              <article
                key={photo.id}
                className="group rounded-2xl overflow-hidden border border-border/60 bg-card shadow-sm hover:ring-2 hover:ring-primary/25 transition-all"
              >
                {src && (
                  <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(index)}
                      className="absolute inset-0 w-full h-full"
                      aria-label={`View ${photo.title || roomLabel(photo.room)}`}
                    >
                      <img
                        src={src}
                        alt={photo.title || roomLabel(photo.room)}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                    </button>

                    {pinsOnPhoto.map((pin) => (
                      <span
                        key={pin.id}
                        className="absolute w-3 h-3 rounded-full bg-primary border border-white shadow pointer-events-none"
                        style={{
                          left: `${(pin.pin_photo_x ?? 0.5) * 100}%`,
                          top: `${(pin.pin_photo_y ?? 0.5) * 100}%`,
                          transform: 'translate(-50%, -50%)',
                        }}
                      />
                    ))}

                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-semibold backdrop-blur pointer-events-none">
                      {roomLabel(photo.room)}
                    </span>

                    {pinCount > 0 && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-primary/90 text-white text-[10px] font-bold pointer-events-none z-[1]">
                        <MapPin className="w-3 h-3" />
                        {pinCount}
                      </span>
                    )}
                  </div>
                )}

                <div className="p-2.5">
                  <p className="text-xs font-semibold text-foreground truncate">{photo.title || roomLabel(photo.room)}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{photo.author_name || 'Listing'}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {lightboxIndex != null && (
        <PropertyPhotoLightbox
          photos={filtered}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onPinPhoto={onPinPhoto}
          photoPins={photoPins}
          showcase={showcase}
          currentUser={currentUser}
          photoPinSession={photoPinSession}
          showRecipientMenu={showRecipientMenu}
          onCloseRecipientMenu={onCloseRecipientMenu}
          invites={invites}
          onRecipientSelect={onRecipientSelect}
          onInvite={onInvite}
        />
      )}
    </>
  );
}