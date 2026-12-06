import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, X } from 'lucide-react';
import { roomLabel } from '@/lib/roomLabels';
import { pinsForPhoto } from '@/lib/workspacePins';
import PinRoomStyleFields from '@/components/workspace/PinRoomStyleFields';
import MessageComposer from '@/components/workspace/MessageComposer';
import PinRecipientMenu from '@/components/workspace/PinRecipientMenu';
import { galleryPhotoSrc } from '@/lib/propertyPhotos';

export default function PropertyPhotoLightbox({
  photos,
  initialIndex = 0,
  onClose,
  onPinPhoto,
  photoPins = [],
  photoPinSession = null,
  showcase,
  currentUser,
  showRecipientMenu = false,
  onCloseRecipientMenu,
  invites = [],
  onRecipientSelect,
  onInvite,
}) {
  const [index, setIndex] = useState(initialIndex);
  const photo = photos[index];
  const pinsOnPhoto = useMemo(
    () => (photo ? pinsForPhoto(photoPins, photo.id) : []),
    [photo, photoPins],
  );

  // Active only when the pin session targets the photo currently in view.
  const pinSession =
    photoPinSession && photo && photoPinSession.photo?.id === photo.id
      ? photoPinSession
      : null;

  useEffect(() => {
    setIndex(initialIndex);
  }, [initialIndex]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
      if (event.key === 'ArrowRight') setIndex((current) => Math.min(photos.length - 1, current + 1));
      if (event.key === 'ArrowLeft') setIndex((current) => Math.max(0, current - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photos.length, onClose]);

  if (!photo) return null;
  const photoSrc = galleryPhotoSrc(photo.image_url || photo.url);

  const handleImageClick = (event) => {
    if (!pinSession || showRecipientMenu) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    pinSession.onPositionChange({ x, y });
  };

  const composerLocked = showRecipientMenu;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <button type="button" className="absolute inset-0" aria-label="Close" onClick={onClose} />

      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden bg-card border border-border shadow-2xl">
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-border/60">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{photo.title || roomLabel(photo.room)}</p>
            <p className="text-xs text-muted-foreground">{roomLabel(photo.room)}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-secondary transition-colors shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className={`relative bg-secondary min-h-0 ${pinSession ? 'flex-1' : 'aspect-[16/10]'}`}>
          <img
            src={photoSrc}
            alt=""
            referrerPolicy="no-referrer"
            onClick={pinSession ? handleImageClick : undefined}
            className={`w-full h-full ${pinSession ? 'object-cover cursor-crosshair' : 'object-contain'}`}
          />

          {pinsOnPhoto.map((pin) => (
            <span
              key={pin.id}
              className="absolute w-3.5 h-3.5 rounded-full bg-primary border-2 border-white shadow pointer-events-none"
              style={{
                left: `${(pin.pin_photo_x ?? 0.5) * 100}%`,
                top: `${(pin.pin_photo_y ?? 0.5) * 100}%`,
                transform: 'translate(-50%, -50%)',
              }}
            />
          ))}

          {pinSession && (
            <span
              className="absolute w-11 h-11 -translate-x-1/2 -translate-y-full pointer-events-none z-10"
              style={{ left: `${pinSession.position.x * 100}%`, top: `${pinSession.position.y * 100}%` }}
            >
              <span className="flex w-11 h-11 rounded-full bg-primary border-[3px] border-white shadow-xl items-center justify-center animate-pulse">
                <MapPin className="w-6 h-6 text-white" />
              </span>
            </span>
          )}

          {!pinSession && onPinPhoto && (
            <button
              type="button"
              onClick={() => onPinPhoto(photo)}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-bold rounded-full shadow-lg hover:bg-primary/90 transition-colors whitespace-nowrap"
              style={{ boxShadow: '0 4px 20px rgba(255,61,139,0.45)' }}
              title="Drop a pin to start a discussion with family"
            >
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/90 shrink-0">
                <MapPin className="w-3 h-3" />
              </span>
              Drop a pin to discuss
            </button>
          )}

          {index > 0 && (
            <button
              type="button"
              onClick={() => setIndex((current) => current - 1)}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {index < photos.length - 1 && (
            <button
              type="button"
              onClick={() => setIndex((current) => current + 1)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {pinSession && (
          <div className="relative shrink-0 max-h-[42vh] overflow-y-auto px-4 py-3 border-t border-border/60 bg-card space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-primary flex items-center gap-1.5 min-w-0">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Tap the image to place your pin</span>
              </p>
              <button
                type="button"
                onClick={pinSession.onCancel}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>

            <PinRoomStyleFields
              showcase={showcase}
              currentUser={currentUser}
              room={pinSession.room}
              onRoomChange={pinSession.onRoomChange}
              styleAttachment={pinSession.styleAttachment}
              onStyleAttachmentChange={pinSession.onStyleAttachmentChange}
              disabled={composerLocked}
            />

            <div className="relative">
              {composerLocked ? (
                <div className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                    Note ready — choose who sees it
                  </p>
                  {pinSession.pinContent?.trim() ? (
                    <p className="mt-1 text-sm text-foreground">{pinSession.pinContent.trim()}</p>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground italic">Voice or media attachment</p>
                  )}
                </div>
              ) : (
                <MessageComposer
                  value={pinSession.pinContent}
                  onChange={pinSession.onPinContentChange}
                  media={pinSession.pinMedia}
                  onSend={pinSession.onPinSend}
                  deferClear
                  sending={pinSession.pinSubmitting}
                  placeholder="Tap mic to speak about this photo, or type..."
                  sendLabel="Pin"
                  intentContext={pinSession.intentContext}
                />
              )}

              {showRecipientMenu && (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 z-40"
                    aria-label="Close recipient menu"
                    onClick={onCloseRecipientMenu}
                  />
                  <PinRecipientMenu
                    invites={invites}
                    showcase={showcase}
                    onSelect={onRecipientSelect}
                    onInvite={onInvite}
                    onClose={onCloseRecipientMenu}
                  />
                </>
              )}
            </div>
          </div>
        )}

        {!pinSession && (
          <div className="px-4 py-3 text-xs text-muted-foreground flex items-center justify-between">
            <span>{photo.author_name || 'Listing'}</span>
            <span>{index + 1} / {photos.length}</span>
          </div>
        )}
      </div>
    </div>
  );
}