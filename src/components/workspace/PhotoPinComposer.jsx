import { MapPin, X } from 'lucide-react';
import { pinAvatarColor } from '@/lib/workspacePins';
import { roomLabel } from '@/lib/roomLabels';
import MessageComposer from '@/components/workspace/MessageComposer';
import PinRoomStyleFields from '@/components/workspace/PinRoomStyleFields';
import PinRecipientMenu from '@/components/workspace/PinRecipientMenu';

/**
 * Pin a note to a spot on a listing photo (click image to move the marker).
 */
export default function PhotoPinComposer({
  photo,
  position,
  onPositionChange,
  existingPins = [],
  room,
  onRoomChange,
  styleAttachment,
  onStyleAttachmentChange,
  showcase,
  currentUser,
  value,
  onChange,
  media,
  onSend,
  sending,
  onCancel,
  intentContext,
  showRecipientMenu = false,
  onCloseRecipientMenu,
  invites = [],
  onRecipientSelect,
  onInvite,
}) {
  const handleImageClick = (event) => {
    if (showRecipientMenu) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    onPositionChange({ x, y });
  };

  const composerLocked = showRecipientMenu;

  return (
    <div className="space-y-3 p-4 border-b border-border/60 bg-card shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-primary shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">Pin on photo</p>
            <p className="text-[11px] text-muted-foreground truncate">
              {photo.title || roomLabel(photo.room)} · tap the image to place your pin
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          aria-label="Cancel photo pin"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={handleImageClick}
        className={`relative w-full rounded-2xl overflow-hidden border border-border/60 bg-secondary aspect-[4/3] ${
          composerLocked ? 'cursor-default opacity-95' : 'cursor-crosshair group'
        }`}
        aria-label="Click to place pin on photo"
      >
        <img
          src={photo.image_url}
          alt={photo.title || roomLabel(photo.room)}
          className="w-full h-full object-cover pointer-events-none"
        />
        {existingPins.map((pin) => {
          const x = (pin.pin_photo_x ?? 0.5) * 100;
          const y = (pin.pin_photo_y ?? 0.5) * 100;
          const color = pinAvatarColor(pin.author_name);
          return (
            <span
              key={pin.id}
              className="absolute w-5 h-5 -translate-x-1/2 -translate-y-full pointer-events-none"
              style={{ left: `${x}%`, top: `${y}%` }}
              title={pin.author_name}
            >
              <span
                className="block w-5 h-5 rounded-full border-2 border-white shadow-md"
                style={{ backgroundColor: color }}
              />
            </span>
          );
        })}
        <span
          className="absolute w-6 h-6 -translate-x-1/2 -translate-y-full pointer-events-none z-10"
          style={{ left: `${position.x * 100}%`, top: `${position.y * 100}%` }}
        >
          <span className="flex w-6 h-6 rounded-full bg-primary border-2 border-white shadow-lg items-center justify-center animate-pulse">
            <MapPin className="w-3.5 h-3.5 text-white" />
          </span>
        </span>
      </button>

      <PinRoomStyleFields
        showcase={showcase}
        currentUser={currentUser}
        room={room}
        onRoomChange={onRoomChange}
        styleAttachment={styleAttachment}
        onStyleAttachmentChange={onStyleAttachmentChange}
        disabled={composerLocked}
      />

      <div className="relative">
        {composerLocked ? (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              Note ready — choose who sees it
            </p>
            {value.trim() ? (
              <p className="mt-1 text-sm text-foreground">{value.trim()}</p>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground italic">Voice or media attachment</p>
            )}
          </div>
        ) : (
          <MessageComposer
            value={value}
            onChange={onChange}
            media={media}
            onSend={onSend}
            deferClear
            sending={sending}
            placeholder="Tap mic to speak about this photo, or type..."
            sendLabel="Pin"
            intentContext={intentContext}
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
  );
}
