import { useRef, useState } from 'react';
import { Camera, Loader2, Upload, Video, X, StickyNote } from 'lucide-react';
import { uploadOpenHousePhoto, deleteOpenHousePhoto } from '@/lib/openHouseApi';
import { toast } from '@/components/ui/use-toast';
import InviteTourItemButton from '@/components/openhouse/InviteTourItemButton';

function isVideo(photo) {
  if (photo?.media_type === 'video') return true;
  const url = photo?.image_url || '';
  return /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url);
}

/**
 * Modal that shows a single note's text and any photos/videos attached to it,
 * and lets the visitor add more photos/videos to the note.
 *
 * Attached media = OpenHousePhoto rows with parent_note_id = note.id.
 */
export default function OpenHouseNoteDetailModal({
  note,
  openHouseId,
  album,
  buyerName,
  attachedMedia = [],
  onClose,
  onMediaChanged,
}) {
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const videoRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  if (!note) return null;

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) => f.type?.startsWith('image/') || f.type?.startsWith('video/'),
    );
    if (!files.length || !openHouseId) return;
    setUploading(true);
    try {
      const privateAlbum = album ? { id: album.id } : null;
      for (const file of files.slice(0, 8)) {
        const isVideo = file.type?.startsWith('video/');
        await uploadOpenHousePhoto(openHouseId, file, {
          privateAlbum,
          mediaType: isVideo ? 'video' : 'image',
          buyerName,
          parentNoteId: note.id,
        });
      }
      toast({ title: 'Added to note' });
      onMediaChanged?.();
    } catch (err) {
      toast({ title: 'Upload failed', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setUploading(false);
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
      if (videoRef.current) videoRef.current.value = '';
    }
  };

  const handleDelete = async (photo) => {
    if (!confirm('Remove this from the note?')) return;
    try {
      await deleteOpenHousePhoto(photo.id);
      onMediaChanged?.();
      toast({ title: 'Removed' });
    } catch (err) {
      toast({ title: 'Could not remove', description: err?.message, variant: 'destructive' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#E4DCD2] bg-[#F6F1EA] p-5 text-[#1A1A2E]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-[#1A1A2E]" />
            Note
          </h3>
          <button type="button" onClick={onClose} className="text-[#8A847C] hover:text-[#1A1A2E]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-3"><InviteTourItemButton item={note} albumAccessToken={album?.access_token || null} /></div>
        <p className="text-sm text-[#1A1A2E] whitespace-pre-wrap rounded-xl bg-white border border-[#E4DCD2] p-3">
          {note.caption}
        </p>
        <p className="text-[11px] text-[#8A847C] mt-1.5">
          {note.buyer_name ? `${note.buyer_name} · ` : ''}
          {new Date(note.created_date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
        </p>

        <div className="mt-4">
          <p className="text-xs font-semibold text-[#6F6A63] mb-2">Photos & videos on this note</p>
          {attachedMedia.length ? (
            <div className="grid grid-cols-3 gap-2">
              {attachedMedia.map((photo) => (
                <div key={photo.id} className="relative group rounded-xl overflow-hidden border border-[#E4DCD2] bg-[#F6F1EA]">
                  {isVideo(photo) ? (
                    <video src={photo.image_url} className="w-full h-24 object-cover" controls />
                  ) : (
                    <img src={photo.image_url} alt={photo.caption || ''} className="w-full h-24 object-cover" loading="lazy" />
                  )}
                  <div className="absolute bottom-1 left-1"><InviteTourItemButton item={photo} albumAccessToken={album?.access_token || null} /></div>
                  <button
                    type="button"
                    onClick={() => handleDelete(photo)}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-[#1A1A2E] flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-[#1A1A2E]"
                    title="Remove"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#8A847C]">No media yet — add some below.</p>
          )}
        </div>

        <input ref={cameraRef} type="file" accept="image/*,video/*" capture="environment" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        <input ref={galleryRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
        <input ref={videoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => handleFiles(e.target.files)} />

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => cameraRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold py-3 disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            Add photo
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => videoRef.current?.click()}
            className="inline-flex items-center justify-center rounded-xl border border-[#E4DCD2] px-3 py-3 text-[#1A1A2E] hover:bg-white disabled:opacity-50"
            title="Record video"
          >
            <Video className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => galleryRef.current?.click()}
            className="inline-flex items-center justify-center rounded-xl border border-[#E4DCD2] px-3 py-3 text-[#1A1A2E] hover:bg-white disabled:opacity-50"
            title="Upload from gallery"
          >
            <Upload className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}