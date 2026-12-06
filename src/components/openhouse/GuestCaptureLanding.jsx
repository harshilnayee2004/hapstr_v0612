import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  ImagePlus,
  Lock,
  MessageCircle,
  StickyNote,
  Timer,
  Upload,
  Video,
} from 'lucide-react';
import useTourTimer from '@/hooks/useTourTimer';
import { useAuth } from '@/lib/AuthContext';
import {
  GUEST_ROOM_CHIPS,
  buyerFacingAddress,
  formatTouringClock,
} from '@/lib/guestLanding';

function HostAvatar({ name, photoUrl }) {
  const [broken, setBroken] = useState(false);
  const initial = (name || 'H').trim().charAt(0).toUpperCase();
  if (photoUrl && !broken) {
    return (
      <img
        src={photoUrl}
        alt=""
        className="h-11 w-11 rounded-full object-cover bg-[#E8E2DA]"
        loading="lazy"
        onError={() => setBroken(true)}
      />
    );
  }
  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#14161C] text-sm font-semibold text-[#F7F3EE]">
      {initial}
    </div>
  );
}

function TouringPill({ album }) {
  const localTour = useRef({ tour_started_at: new Date().toISOString(), can_manage_timer: true });
  const { timing, stop } = useTourTimer(
    album?.tour_started_at
      ? { tour_started_at: album.tour_started_at, tour_stopped_at: album.tour_stopped_at, can_manage_timer: true }
      : localTour.current,
    album?.access_token || null,
  );
  if (!timing) return null;
  const label = timing.stopped
    ? `Stopped · ${formatTouringClock(timing.seconds)}`
    : `Touring · ${formatTouringClock(timing.seconds)}`;

  return (
    <button
      type="button"
      onClick={stop}
      disabled={timing.stopped}
      aria-label={timing.stopped ? label : `${label}. Tap to stop`}
      className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#E4DCD2] bg-white/90 px-3 py-1 text-[12px] font-medium text-[#14161C] shadow-sm backdrop-blur disabled:opacity-70"
    >
      <Timer className="h-3.5 w-3.5 text-[#6F6A63]" aria-hidden />
      {label}
    </button>
  );
}

export default function GuestCaptureLanding({
  openHouse,
  showcase,
  album,
  personalPhotos = [],
  standaloneNotes = [],
  notesByPhoto,
  uploading = false,
  ended = false,
  canGoBack = false,
  onBack,
  onDoneTouring,
  onTakePhoto,
  onUpload,
  onVideo,
  onAddNote,
  onOpenPhoto,
  onOpenNote,
  onRoomTagChange,
  renderPhoto,
}) {
  const { isAuthenticated } = useAuth();
  const [roomTag, setRoomTag] = useState(null);
  const [showMoreRooms, setShowMoreRooms] = useState(false);
  const facing = buyerFacingAddress(showcase, openHouse);
  const coverUrl = showcase?.thumbnail_url || personalPhotos.find((p) => p.image_url)?.image_url || null;
  const hostName = showcase?.realtor_name || 'Listing agent';
  const brokerage = showcase?.realtor_license_info || showcase?.realtor_email || '';
  const hostPhoto = showcase?.realtor_photo_url || null;
  const messagesPath = showcase?.id
    ? `/my-properties/messages?showcase=${encodeURIComponent(showcase.id)}`
    : null;
  const messageHref = messagesPath
    ? (isAuthenticated ? messagesPath : `/login?redirect=${encodeURIComponent(messagesPath)}`)
    : null;
  const isLive = openHouse?.status === 'active';
  const primaryRooms = GUEST_ROOM_CHIPS.slice(0, 3);
  const extraRooms = GUEST_ROOM_CHIPS.slice(3);
  const visibleRooms = showMoreRooms ? GUEST_ROOM_CHIPS : primaryRooms;

  const selectRoom = (chip) => {
    const next = roomTag === chip.label ? null : chip.label;
    setRoomTag(next);
    onRoomTagChange?.(next);
  };

  const empty = personalPhotos.length === 0 && standaloneNotes.length === 0;

  return (
    <div className="min-h-screen bg-[#F7F3EE] text-[#14161C] pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-b-[16px]">
        <div className="relative h-[200px] w-full bg-[#E8E2DA]">
          {coverUrl ? (
            <img src={coverUrl} alt="" className="h-full w-full object-cover" loading="eager" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#D8D0C6] via-[#E8E2DA] to-[#C9C0B4]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />

          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
            {canGoBack ? (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur"
                aria-label="Go back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              <span className="min-w-11" />
            )}
            {!ended ? (
              <button
                type="button"
                onClick={onDoneTouring}
                className="inline-flex min-h-11 items-center rounded-full bg-black/35 px-3.5 text-[13px] font-medium text-white backdrop-blur"
              >
                Done touring
              </button>
            ) : (
              <span className="inline-flex min-h-11 items-center rounded-full bg-black/35 px-3.5 text-[13px] font-medium text-white/90 backdrop-blur">
                View your folder
              </span>
            )}
          </div>

          <div className="absolute inset-x-0 bottom-0 space-y-2 p-4 pt-10">
            <h1 className="max-w-[22rem] text-[24px] font-semibold leading-[28px] text-white">
              {facing.street}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              {facing.cityLine ? (
                <p className="text-[13px] font-medium text-white/85">{facing.cityLine}</p>
              ) : null}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isLive && !ended
                    ? 'bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/40'
                    : 'bg-white/15 text-white/80 ring-1 ring-white/20'
                }`}
              >
                {isLive && !ended ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
                ) : null}
                Open house · {isLive && !ended ? 'Live' : 'Ended'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-3 px-4 pt-3">
        {/* Host strip */}
        <div className="flex items-center gap-3 rounded-2xl border border-[#E4DCD2] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(20,22,28,0.04)]">
          <HostAvatar name={hostName} photoUrl={hostPhoto} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight text-[#14161C]">{hostName}</p>
            {brokerage ? (
              <p className="truncate text-[12px] text-[#6F6A63]">{brokerage}</p>
            ) : (
              <p className="text-[12px] text-[#6F6A63]">Your host for this open house</p>
            )}
          </div>
          {messageHref ? (
            <Link
              to={messageHref}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#E4DCD2] bg-[#F7F3EE] px-3 text-[13px] font-medium text-[#14161C]"
            >
              <MessageCircle className="h-4 w-4" />
              Message
            </Link>
          ) : null}
        </div>

        {/* Privacy + timer */}
        <div className="flex flex-wrap items-center gap-2">
          <p className="inline-flex min-w-0 flex-1 items-start gap-2 text-[13px] leading-snug text-[#6F6A63]">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6F6A63]" aria-hidden />
            <span>Your private folder. Only you see your photos and notes until you share.</span>
          </p>
          {!ended ? <TouringPill album={album} /> : null}
        </div>

        {ended ? (
          <div className="rounded-2xl border border-[#E4DCD2] bg-white px-4 py-3 text-[13px] text-[#6F6A63]">
            This open house has ended. You can still view your folder.
          </div>
        ) : null}

        {/* Empty / grid */}
        {empty ? (
          <div className="rounded-2xl border border-dashed border-[#E4DCD2] bg-white px-4 py-6 text-center shadow-[0_1px_2px_rgba(20,22,28,0.03)]">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F7F3EE]">
              <ImagePlus className="h-7 w-7 text-[#6F6A63]" aria-hidden />
            </div>
            <p className="text-[15px] font-semibold leading-[22px] text-[#14161C]">
              Start with the room you love most
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {visibleRooms.map((chip) => {
                const active = roomTag === chip.label;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={ended}
                    onClick={() => selectRoom(chip)}
                    className={`min-h-11 rounded-full px-3.5 text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[#14161C] text-[#F7F3EE]'
                        : 'border border-[#E4DCD2] bg-[#F7F3EE] text-[#14161C]'
                    } disabled:opacity-50`}
                  >
                    {chip.label}
                  </button>
                );
              })}
              {!showMoreRooms ? (
                <button
                  type="button"
                  disabled={ended}
                  onClick={() => setShowMoreRooms(true)}
                  className="min-h-11 rounded-full border border-[#E4DCD2] bg-white px-3.5 text-[13px] font-medium text-[#14161C] disabled:opacity-50"
                >
                  + more
                </button>
              ) : null}
            </div>
            {showMoreRooms && extraRooms.length ? null : null}
            <p className="mt-3 text-[13px] leading-snug text-[#8A847C]">
              Notes like “needs new floors” help you compare later.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold tracking-wide text-[#14161C]">My photos</h2>
              {!ended && roomTag ? (
                <span className="rounded-full bg-[#14161C] px-2.5 py-0.5 text-[11px] font-medium text-[#F7F3EE]">
                  Next: {roomTag}
                </span>
              ) : null}
            </div>
            {!ended ? (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {GUEST_ROOM_CHIPS.map((chip) => {
                  const active = roomTag === chip.label;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => selectRoom(chip)}
                      className={`min-h-9 shrink-0 rounded-full px-3 text-[12px] font-medium ${
                        active ? 'bg-[#14161C] text-[#F7F3EE]' : 'border border-[#E4DCD2] bg-white text-[#14161C]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              {personalPhotos.map((photo) =>
                renderPhoto ? (
                  <div key={photo.id} className="min-w-0">
                    {renderPhoto(photo)}
                  </div>
                ) : (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => onOpenPhoto?.(photo)}
                    className="overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white text-left shadow-sm"
                  >
                    {photo.image_url ? (
                      <img src={photo.image_url} alt={photo.caption || 'Tour photo'} className="aspect-square w-full object-cover" loading="lazy" />
                    ) : null}
                    {photo.caption ? (
                      <p className="px-2.5 py-2 text-[12px] font-medium text-[#14161C]">{photo.caption}</p>
                    ) : null}
                  </button>
                ),
              )}
            </div>
            {standaloneNotes.length > 0 ? (
              <div className="space-y-2">
                {standaloneNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onOpenNote?.(note)}
                    className="w-full rounded-2xl border border-[#E4DCD2] bg-white p-3 text-left shadow-sm"
                  >
                    <p className="text-[15px] leading-[22px] text-[#14161C] whitespace-pre-wrap">{note.caption}</p>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E4DCD2] bg-[#F7F3EE]/96 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-end gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <button
            type="button"
            disabled={ended}
            onClick={onAddNote}
            className="inline-flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border border-[#E4DCD2] bg-white px-2 py-2 text-[#14161C] disabled:opacity-50"
          >
            <StickyNote className="h-5 w-5" />
            <span className="text-[11px] font-medium">Note</span>
          </button>
          <button
            type="button"
            disabled={ended || uploading}
            onClick={onTakePhoto}
            className="inline-flex h-14 flex-[1.6] items-center justify-center gap-2 rounded-2xl bg-[#14161C] px-4 text-[#F7F3EE] shadow-md disabled:opacity-50"
          >
            <Camera className="h-6 w-6" />
            <span className="text-[15px] font-semibold">{uploading ? 'Saving…' : 'Take photo'}</span>
          </button>
          <button
            type="button"
            disabled={ended || uploading}
            onClick={onUpload}
            className="inline-flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border border-[#E4DCD2] bg-white px-2 py-2 text-[#14161C] disabled:opacity-50"
          >
            <Upload className="h-5 w-5" />
            <span className="text-[11px] font-medium">Upload</span>
          </button>
          <button
            type="button"
            disabled={ended || uploading}
            onClick={onVideo}
            className="inline-flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border border-[#E4DCD2] bg-white px-2 py-2 text-[#14161C] disabled:opacity-50"
          >
            <Video className="h-5 w-5" />
            <span className="text-[11px] font-medium">Video</span>
          </button>
        </div>
      </div>
    </div>
  );
}
