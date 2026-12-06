import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Loader2, StickyNote, Upload, Video, X } from 'lucide-react';
import {
  createOpenHouseAlbum,
  ensureActiveOpenHouse,
  listAlbumPhotos,
  uploadOpenHousePhoto,
} from '@/lib/openHouseApi';
import OpenHouseNoteComposer from '@/components/openhouse/OpenHouseNoteComposer';
import { toast } from '@/components/ui/use-toast';

/**
 * Merged-hub capture strip: lives at the bottom of the 3D map area so every
 * photo, video, and note a buyer takes drops straight into this home's workspace.
 * Captures are stored in the showcase's active open-house album (private to the
 * contributor). Thumbnails enlarge on click.
 */
export default function HomeHubCapturePanel({ showcase, buyerName = '' }) {
  const [openHouse, setOpenHouse] = useState(null);
  const [album, setAlbum] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const cameraRef = useRef(null);
  const videoRef = useRef(null);
  const galleryRef = useRef(null);

  const loadPhotos = useCallback(async (oh, al) => {
    if (!oh?.id || !al?.access_token) { setPhotos([]); return; }
    try {
      const data = await listAlbumPhotos(al.access_token, { openHouseId: oh.id, limit: 100 });
      setPhotos(data?.photos || []);
    } catch {
      setPhotos([]);
    }
  }, []);

  useEffect(() => {
    if (!showcase?.id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const oh = await ensureActiveOpenHouse(showcase);
        if (cancelled) return;
        setOpenHouse(oh);
        let al = null;
        try {
          const data = await createOpenHouseAlbum(oh.id);
          al = data?.album || data;
        } catch { al = null; }
        if (cancelled) return;
        setAlbum(al);
        await loadPhotos(oh, al);
      } catch (err) {
        // Capture is best-effort; the hub still works without it.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [showcase?.id, loadPhotos]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) => f.type?.startsWith('image/') || f.type?.startsWith('video/'),
    );
    if (!files.length || !openHouse?.id) return;
    setUploading(true);
    try {
      let activeAlbum = album;
      const privateAlbum = album ? { id: album.id } : null;
      for (const file of files.slice(0, 5)) {
        const isVideo = file.type?.startsWith('video/');
        const res = await uploadOpenHousePhoto(openHouse.id, file, {
          privateAlbum,
          mediaType: isVideo ? 'video' : 'image',
          buyerName,
        });
        if (res?._album) { setAlbum(res._album); activeAlbum = res._album; }
      }
      await loadPhotos(openHouse, activeAlbum);
      toast({ title: 'Saved to this home' });
    } catch (err) {
      toast({ title: 'Upload failed', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setUploading(false);
      if (cameraRef.current) cameraRef.current.value = '';
      if (videoRef.current) videoRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
    }
  };

  const mediaPhotos = photos.filter((p) => p.image_url && !p.parent_note_id);
  const notes = photos.filter((p) => !p.image_url);
  const isVideo = (p) => p.media_type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(p.image_url || '');

  return (
    <div className="absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/85 via-black/65 to-transparent px-3 pt-4 pb-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setNoteOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 hover:bg-rose-400 px-3 py-1.5 text-xs font-semibold text-white shadow"
        >
          <StickyNote className="w-3.5 h-3.5" />
          Note
        </button>
        <button
          type="button"
          disabled={uploading || loading}
          onClick={() => cameraRef.current?.click()}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white disabled:opacity-50"
          title="Take photo"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        </button>
        <button
          type="button"
          disabled={uploading || loading}
          onClick={() => videoRef.current?.click()}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white disabled:opacity-50"
          title="Record video"
        >
          <Video className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={uploading || loading}
          onClick={() => galleryRef.current?.click()}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white disabled:opacity-50"
          title="Upload from gallery"
        >
          <Upload className="w-4 h-4" />
        </button>
      </div>

      {mediaPhotos.length > 0 ? (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {mediaPhotos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setLightbox(p)}
              className="shrink-0 w-16 h-16 rounded-lg overflow-hidden border border-white/20 bg-white/10"
            >
              {isVideo(p) ? (
                <video src={p.image_url} className="w-full h-full object-cover" muted />
              ) : (
                <img src={p.image_url} alt={p.caption || ''} className="w-full h-full object-cover" loading="lazy" />
              )}
            </button>
          ))}
        </div>
      ) : null}

      {notes.length > 0 ? (
        <div className="mt-1.5 space-y-1 max-h-16 overflow-y-auto">
          {notes.slice(0, 4).map((n) => (
            <div key={n.id} className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-white/85 whitespace-pre-wrap line-clamp-2">
              {n.caption}
            </div>
          ))}
        </div>
      ) : null}

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      <input ref={videoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      <input ref={galleryRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />

      <OpenHouseNoteComposer
        open={noteOpen}
        onOpenChange={setNoteOpen}
        openHouseId={openHouse?.id}
        album={album}
        buyerName={buyerName}
        onNoteAdded={() => loadPhotos(openHouse, album)}
      />

      {lightbox ? (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center" onClick={() => setLightbox(null)}>
          <button type="button" className="absolute top-4 right-4 text-white/80 hover:text-white" onClick={() => setLightbox(null)} aria-label="Close">
            <X className="w-6 h-6" />
          </button>
          {isVideo(lightbox) ? (
            <video src={lightbox.image_url} controls autoPlay className="max-h-[90vh] max-w-[95vw] object-contain" />
          ) : (
            <img src={lightbox.image_url} alt={lightbox.caption || ''} className="max-h-[90vh] max-w-[95vw] object-contain" />
          )}
        </div>
      ) : null}
    </div>
  );
}