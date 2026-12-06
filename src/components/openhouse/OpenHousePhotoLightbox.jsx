import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, MapPin, MessageCircle, StickyNote, X } from 'lucide-react';
import { ensureGuestClaim } from '@/lib/guestClaim';
import { addOpenHousePhotoComment, createOpenHouseNote } from '@/lib/openHouseApi';
import { toast } from '@/components/ui/use-toast';
import OpenHouseVideoPlayer from '@/components/openhouse/OpenHouseVideoPlayer';
import InviteTourItemButton from '@/components/openhouse/InviteTourItemButton';
import VideoNotes from '@/components/openhouse/VideoNotes';

function isVideoMedia(photo) {
  if (photo?.media_type === 'video') return true;
  return /\.(mp4|mov|avi|webm|mkv|m4v|ogg)(\?|$)/i.test(photo?.image_url || '');
}

/**
 * Expand an open-house photo and pin comments at relative (0–1) x/y.
 * Anyone can comment on public visitor photos and realtor listing photos.
 */
export default function OpenHousePhotoLightbox({
  photo,
  openHouseId = null,
  photos = null,
  onNavigate = null,
  onClose,
  onPhotoUpdated,
  canComment = true,
  albumAccessToken = null,
  visibilityLabel = null,
  notes = [],
  album = null,
  buyerName = '',
  onNoteAdded = null,
  onCommentPosted = null,
}) {
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [posting, setPosting] = useState(false);
  const [localPhoto, setLocalPhoto] = useState(photo);
  const [pinMode, setPinMode] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [notePosting, setNotePosting] = useState(false);
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const containerRef = useRef(null);
  const videoRef = useRef(null);

  const gallery = Array.isArray(photos) && photos.length ? photos : (photo ? [photo] : []);
  const currentIndex = useMemo(() => {
    if (!localPhoto?.id) return 0;
    const idx = gallery.findIndex((p) => String(p.id) === String(localPhoto.id));
    return idx >= 0 ? idx : 0;
  }, [gallery, localPhoto?.id]);
  const hasPrev = Boolean(onNavigate && currentIndex > 0);
  const hasNext = Boolean(onNavigate && currentIndex < gallery.length - 1);

  // Reset the in-progress pin/draft only when navigating to a DIFFERENT photo.
  // The parent refreshes the photo object reference on its 8s poll (via the
  // hash sync), which used to blow away a pin the user just placed before they
  // could type. Keying on the id keeps the draft alive across poll refreshes.
  useEffect(() => {
    setLocalPhoto(photo);
    setDraft('');
    setPending(null);
    setActiveId(null);
    setNoteDraft('');
    setShowNoteComposer(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo?.id]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
      if (event.target instanceof Element && event.target.closest('input, textarea, video, [contenteditable="true"]')) return;
      if (event.key === 'ArrowLeft' && hasPrev) onNavigate?.(currentIndex - 1);
      if (event.key === 'ArrowRight' && hasNext) onNavigate?.(currentIndex + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onNavigate, hasPrev, hasNext, currentIndex]);

  const comments = useMemo(
    () => (Array.isArray(localPhoto?.comments) ? localPhoto.comments : []),
    [localPhoto],
  );

  // Notes linked to this photo: notes created FROM this photo (parent_photo_id),
  // plus the note this photo was attached TO (parent_note_id), if any.
  const linkedNotes = useMemo(() => {
    if (!localPhoto?.id || !Array.isArray(notes)) return [];
    const fromPhoto = notes.filter((n) => n.parent_photo_id === localPhoto.id);
    const parentNote = notes.find((n) => n.id === localPhoto.parent_note_id);
    return parentNote ? [parentNote, ...fromPhoto] : fromPhoto;
  }, [notes, localPhoto]);

  const isListing = localPhoto?.source === 'listing' || localPhoto?.source === 'agent';
  const isVideo = isVideoMedia(localPhoto);
  const hasRealPhotoId = Boolean(
    localPhoto?.id
    && !localPhoto?._is_listing_placeholder
    && !String(localPhoto.id).startsWith('cover-')
    && !String(localPhoto.id).startsWith('listing-'),
  );
  const canPostListing = Boolean(isListing && openHouseId && localPhoto?.image_url);
  const commentable = Boolean(canComment && (hasRealPhotoId || canPostListing));
  const canAddNote = Boolean(hasRealPhotoId && openHouseId);
  // Videos support linked notes only; pins are reserved for images.
  const canPin = commentable && !isVideo;

  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  const startPinMode = () => {
    if (!canPin) return;
    videoRef.current?.pause();
    setPinMode(true);
    setPending({ x: 0.5, y: 0.5 });
    setActiveId(null);
  };

  const onPinPointerDown = (event) => {
    if (!pending) return;
    event.stopPropagation();
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    setDragging(true);
  };

  const onPinPointerMove = (event) => {
    if (!dragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clamp01((event.clientX - rect.left) / rect.width);
    const y = clamp01((event.clientY - rect.top) / rect.height);
    setPending((p) => (p ? { ...p, x, y } : p));
  };

  const onPinPointerUp = (event) => {
    setDragging(false);
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* ignore */ }
  };

  const handleImageClick = (event) => {
    if (!canPin) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    setPending({ x, y });
    setPinMode(true);
    setActiveId(null);
  };

  const startVideoComment = () => {
    if (!commentable || isVideo) return;
    setPending({ x: 0.5, y: 0.5 });
    setActiveId(null);
  };

  const handlePostNote = async () => {
    if (!canAddNote || !noteDraft.trim()) return;
    setNotePosting(true);
    try {
      ensureGuestClaim();
      await createOpenHouseNote(openHouseId, noteDraft, {
        album,
        buyerName,
        parentPhotoId: localPhoto.id,
      });
      setNoteDraft('');
      setShowNoteComposer(false);
      onNoteAdded?.();
      toast({ title: isVideo ? 'Note linked to video' : 'Note linked to photo' });
    } catch (err) {
      toast({ title: 'Could not save note', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setNotePosting(false);
    }
  };

  const handlePost = async () => {
    if (!canPin || !draft.trim()) return;
    const pin = pending;
    if (!pin) return;
    setPosting(true);
    try {
      ensureGuestClaim();
      const payload = {
        text: draft.trim(),
        x: pin.x,
        y: pin.y,
        accessToken: albumAccessToken,
      };
      let data;
      if (hasRealPhotoId) {
        data = await addOpenHousePhotoComment(localPhoto.id, payload);
      } else {
        data = await addOpenHousePhotoComment(null, {
          ...payload,
          openHouseId,
          imageUrl: localPhoto.image_url,
          designIdeaId: localPhoto.design_idea_id || localPhoto._design_idea_id || undefined,
          caption: localPhoto.caption,
        });
      }
      const next = {
        ...localPhoto,
        ...(data?.photo || {}),
        // A comment response is metadata, not a replacement playback source.
        image_url: localPhoto.image_url,
        media_type: localPhoto.media_type,
        comments: data?.photo?.comments || [...comments, data.comment].filter(Boolean),
        source: data?.photo?.source || localPhoto.source || (isListing ? 'listing' : 'visitor'),
        _is_listing_placeholder: false,
      };
      setLocalPhoto(next);
      onPhotoUpdated?.(next);
      setDraft('');
      setPending(null);
      setActiveId(data?.comment?.id || null);
      toast({ title: 'Comment posted' });
      onCommentPosted?.();
    } catch (err) {
      toast({
        title: 'Could not post comment',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setPosting(false);
    }
  };

  if (!localPhoto?.image_url) return null;

  const active = comments.find((c) => c.id === activeId) || null;
  const sectionLabel = isListing
    ? 'Agent'
    : (localPhoto.visibility === 'private' ? 'Private' : 'Visitor');

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
      <button type="button" className="absolute inset-0" aria-label="Close" onClick={onClose} />

      <div className="relative z-10 w-full max-w-4xl max-h-[92svh] overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[#F6F1EA] border border-[#E4DCD2] shadow-2xl flex flex-col">
        <div className="flex items-center justify-end gap-2 px-2 py-1 shrink-0">
          {hasRealPhotoId && albumAccessToken && <InviteTourItemButton item={localPhoto} albumAccessToken={albumAccessToken} />}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#8A847C] hover:text-[#1A1A2E] hover:bg-white/5 shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <div
            ref={containerRef}
            role={canPin ? 'button' : undefined}
            tabIndex={canPin ? 0 : undefined}
            onClick={handleImageClick}
            onKeyDown={(event) => {
              if (!commentable) return;
              if (event.key === 'Enter' || event.key === ' ') {
                // Keyboard users can still use the comment list; image keyboard pin omitted.
              }
            }}
            className={`relative w-full bg-black aspect-[4/3] sm:aspect-[16/10] ${
              canPin ? 'cursor-crosshair' : 'cursor-default'
            }`}
            aria-label={canPin ? 'Tap to place a comment pin' : 'Photo'}
          >
            {isVideo ? (
              <OpenHouseVideoPlayer key={localPhoto.id} src={localPhoto.image_url} videoRef={videoRef} />
            ) : (
              <img
                src={localPhoto.image_url}
                alt={localPhoto.caption || 'Open house photo'}
                className="w-full h-full object-contain pointer-events-none"
              />
            )}

            {!isVideo && comments.map((comment) => (
              <button
                key={comment.id}
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveId(comment.id);
                  setPending(null);
                }}
                className={`absolute w-4 h-4 rounded-full border-2 border-white shadow ${
                  activeId === comment.id ? 'bg-[#1A1A2E] scale-125' : 'bg-[#1A1A2E]'
                }`}
                style={{
                  left: `${(comment.x ?? 0.5) * 100}%`,
                  top: `${(comment.y ?? 0.5) * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                title={comment.text}
                aria-label={`Comment by ${comment.author_name || 'Guest'}`}
              />
            ))}

            {pending && !isVideo ? (
              <span
                onPointerDown={onPinPointerDown}
                onPointerMove={onPinPointerMove}
                onPointerUp={onPinPointerUp}
                className={`absolute w-5 h-5 rounded-full bg-white border-2 border-[#1A1A2E] shadow-lg touch-none ${
                  dragging ? 'cursor-grabbing' : 'cursor-grab animate-pulse'
                }`}
                style={{
                  left: `${pending.x * 100}%`,
                  top: `${pending.y * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              />
            ) : null}

            {hasPrev ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onNavigate?.(currentIndex - 1);
                }}
                className="absolute left-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/55 text-[#1A1A2E] hover:bg-black/75"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : null}

            {hasNext ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onNavigate?.(currentIndex + 1);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/55 text-[#1A1A2E] hover:bg-black/75"
                aria-label="Next photo"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            ) : null}
          </div>

          <div className="px-4 py-3 space-y-3 border-t border-[#E4DCD2]">


            {isVideo ? (
              <VideoNotes
                notes={linkedNotes}
                open={showNoteComposer}
                draft={noteDraft}
                onDraftChange={setNoteDraft}
                saving={notePosting}
                onSave={handlePostNote}
                onCancel={() => { setShowNoteComposer(false); setNoteDraft(''); }}
              />
            ) : null}
            {canPin && pending ? (
              <div className="space-y-2">
                {pending ? (
                  <p className="text-xs text-[#8A847C] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#1A1A2E]" />
                    Pin at {Math.round(pending.x * 100)}%, {Math.round(pending.y * 100)}%
                  </p>
                ) : (
                  <p className="text-xs text-[#8A847C] inline-flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-[#1A1A2E]" />
                    Leave a comment on this video
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handlePost();
                      }
                    }}
                    placeholder="Write a comment…"
                    maxLength={500}
                    autoFocus
                    className="flex-1 rounded-xl bg-white/5 border border-[#E4DCD2] px-3 py-2.5 text-sm text-[#1A1A2E] placeholder:text-[#1A1A2E]/35 focus:outline-none focus:ring-1 focus:ring-[#1A1A2E]/30"
                  />
                  <button
                    type="button"
                    disabled={posting || !draft.trim()}
                    onClick={handlePost}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] px-4 py-2.5 text-sm font-semibold text-[#1A1A2E] disabled:opacity-50"
                  >
                    {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
                    Post
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => { setPending(null); setDraft(''); setPinMode(false); }}
                  className="text-xs text-[#8A847C] hover:text-[#6F6A63]"
                >
                  Cancel pin
                </button>
              </div>
            ) : null}

            {comments.length > 0 ? (
              <div className="space-y-2 max-h-40 overflow-y-auto">

                {comments.map((comment) => (
                  <button
                    key={comment.id}
                    type="button"
                    onClick={() => {
                      setActiveId(comment.id);
                      setPending(null);
                    }}
                    className="w-full text-left rounded-lg px-2.5 py-2 border border-primary/50 bg-primary/10"
                  >

                    <p className="text-sm text-[#1A1A2E] line-clamp-2">{comment.text}</p>
                  </button>
                ))}
              </div>
            ) : null}


          </div>
        </div>

        {(isVideo ? canAddNote && !showNoteComposer : commentable && !pending) ? (
          <div className="shrink-0 border-t border-[#E4DCD2] p-3 bg-[#F6F1EA]">
            <button
              type="button"
              onClick={isVideo ? () => { videoRef.current?.pause(); setShowNoteComposer(true); } : startPinMode}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] px-4 py-3 text-sm font-semibold text-[#1A1A2E] transition-colors"
            >
              {isVideo ? <StickyNote className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
              {isVideo ? 'Note' : 'Pin and Note'}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}