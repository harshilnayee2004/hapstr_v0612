import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, Check, LayoutDashboard, Loader2, Lock, Pencil, Share, Upload, X } from 'lucide-react';
import OpenHousePhotoCard from '@/components/openhouse/OpenHousePhotoCard';
import OpenHousePhotoLightbox from '@/components/openhouse/OpenHousePhotoLightbox';
import OpenHouseNoteDetailModal from '@/components/openhouse/OpenHouseNoteDetailModal';
import OpenHouseNoteComposer from '@/components/openhouse/OpenHouseNoteComposer';
import OpenHouseAlbumCaptureBar from '@/components/openhouse/OpenHouseAlbumCaptureBar';
import FolderMessageButton from '@/components/openhouse/FolderMessageButton';
import OpenHouseTourTimer from '@/components/openhouse/OpenHouseTourTimer';
import { useAuth } from '@/lib/AuthContext';
import { ensureGuestClaim } from '@/lib/guestClaim';
import {
  buyerDashboardHref,
  buyerDashboardLoginHref } from
'@/lib/openHouseBuyer';
import {
  createOpenHouseAlbum,
  deleteOpenHousePhoto,
  listAlbumPhotos,
  publishAlbumMediaForRealtor,
  setOpenHousePhotoVisibility,
  updateOpenHouseAlbum,
  uploadOpenHousePhoto } from
'@/lib/openHouseApi';
import {
  clearPhotoHash,
  findPhotoInList,
  openHousePath,
  parsePhotoHash,
  setPhotoHash,
  storeAlbum } from
'@/lib/openHouseNavigation';
import { toastPrivateAlbumAdded } from '@/lib/openHouseToast';
import { buildAlbumShareUrl, buildPhotoShareUrl, shareLink } from '@/lib/openHouseShare';
import OpenHousePhoneCaptureModal from '@/components/openhouse/OpenHousePhoneCaptureModal';
import { toast } from '@/components/ui/use-toast';

export default function OpenHouseAlbum() {
  const { token, albumToken } = useParams();
  const location = useLocation();
  const tourListToken = location.state?.tourListToken;
  const backHref = `${openHousePath(tourListToken || token) || '/'}?view=tours`;
  const [searchParams] = useSearchParams();
  const receiverMode = searchParams.get('shared') === '1';
  const { isAuthenticated, user } = useAuth();
  const buyerName = user?.full_name || user?.email || '';
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const videoRef = useRef(null);
  const [noteOpen, setNoteOpen] = useState(false);

  const [album, setAlbum] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [activeNote, setActiveNote] = useState(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [mandatoryPhone, setMandatoryPhone] = useState(false);
  const phoneSubmittedKey = `oh-phone-submitted:${token}`;
  const repliedKey = `oh-receiver-replied:${token}`;

  const dashboardHref = isAuthenticated ?
  buyerDashboardHref({ redirectOpenHouseToken: token }) :
  buyerDashboardLoginHref({ redirectOpenHouseToken: token });

  // Folder-list visits return to the list, rather than resuming capture.
  useEffect(() => {
    if (tourListToken) return;
    try {sessionStorage.setItem(`oh-from-album:${token}`, '1');} catch {/* ignore */}
  }, [token, tourListToken]);

  const refreshPhotos = async () => {
    const data = await listAlbumPhotos(albumToken, {
      openHouseId: album?.open_house_id
    });
    setPhotos(data.photos || []);
    if (data.album) {
      setAlbum(data.album);
      setDraftTitle(data.album.title || '');
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!albumToken) return;
      setLoading(true);
      setError(null);
      try {
        const data = await listAlbumPhotos(albumToken);
        if (cancelled) return;
        setAlbum(data.album);
        setDraftTitle(data.album?.title || '');
        setPhotos(data.photos || []);
        if (data.album?.open_house_id) {
          storeAlbum(data.album.open_house_id, {
            id: data.album.id,
            access_token: albumToken,
            title: data.album.title
          });
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Album not found');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {cancelled = true;};
  }, [albumToken]);

  useEffect(() => {
    if (!album?.open_house_id || !photos.length) return undefined;
    let cancelled = false;
    publishAlbumMediaForRealtor(photos, {
      openHouseId: album.open_house_id,
      buyerName,
    }).catch(() => {
      if (cancelled) return;
    });
    return () => { cancelled = true; };
  }, [album?.open_house_id, photos, buyerName]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type?.startsWith('image/') || f.type?.startsWith('video/'));
    if (!files.length || !album?.id || !album?.open_house_id) return;

    setUploading(true);
    try {
      ensureGuestClaim();
      const uploadedIds = [];
      for (const file of files.slice(0, 8)) {
        const photo = await uploadOpenHousePhoto(album.open_house_id, file, {
          privateAlbum: { ...album, access_token: albumToken },
          mediaType: file.type?.startsWith('video/') ? 'video' : 'image',
          buyerName,
        });
        if (photo?.id) uploadedIds.push(photo.id);
      }
      // Ensure ownership + move any public leftovers
      const created = await createOpenHouseAlbum(album.open_house_id);
      if (Array.isArray(created?.privatized_ids)) {
        uploadedIds.push(...created.privatized_ids.filter((id) => !uploadedIds.includes(id)));
      }
      await refreshPhotos();
      toastPrivateAlbumAdded({
        photoIds: uploadedIds,
        accessToken: albumToken,
        onReverted: refreshPhotos
      });
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: err?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setUploading(false);
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
      if (videoRef.current) videoRef.current.value = '';
    }
  };

  const handleSaveTitle = async () => {
    const nextTitle = draftTitle.trim();
    if (!nextTitle || !albumToken) return;
    setSavingTitle(true);
    try {
      const data = await updateOpenHouseAlbum(albumToken, { title: nextTitle });
      const updatedAlbum = data?.album || null;
      if (updatedAlbum) {
        setAlbum(updatedAlbum);
        setDraftTitle(updatedAlbum.title || '');
        if (updatedAlbum.open_house_id) storeAlbum(updatedAlbum.open_house_id, updatedAlbum);
      }
      setEditingTitle(false);
      toast({ title: 'Album name updated' });
    } catch (err) {
      toast({
        title: 'Could not rename album',
        description: err?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setSavingTitle(false);
    }
  };

  const handleMakePublic = async (photo) => {
    await setOpenHousePhotoVisibility(photo.id, 'public');
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    toast({
      title: 'Made public',
      description: 'This photo is back on the open house wall.'
    });
  };

  const handleDelete = async (photo) => {
    if (!confirm('Delete this photo from your album?')) return;
    await deleteOpenHousePhoto(photo.id);
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    toast({ title: 'Photo deleted' });
  };

  const openLightbox = useCallback((photo) => {
    if (!photo) return;
    if (!photo.image_url) { setActiveNote(photo); return; }
    const withSection = { ...photo, source: photo.source || 'album', visibility: 'private' };
    setLightboxPhoto(withSection);
    setPhotoHash(withSection);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxPhoto(null);
    clearPhotoHash();
  }, []);

  const navigateLightbox = useCallback((index) => {
    const next = photos[index];
    if (!next) return;
    openLightbox(next);
  }, [photos, openLightbox]);

  useEffect(() => {
    if (!photos.length) return undefined;
    const applyHash = () => {
      const parsed = parsePhotoHash(window.location.hash);
      if (!parsed || parsed.section !== 'album') {
        if (!parsed) setLightboxPhoto(null);
        return;
      }
      const found = findPhotoInList(photos, parsed);
      if (found) setLightboxPhoto({ ...found, source: 'album', visibility: 'private' });
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [photos]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F1EA] text-[#1A1A2E]">
        <Loader2 className="w-8 h-8 animate-spin text-[#1A1A2E]" />
      </div>);

  }

  if (error || !album) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F6F1EA] text-[#1A1A2E] px-6 text-center">
        <p className="text-lg font-medium">{error || 'Album not found'}</p>
        <Link to={backHref} className="text-sm text-[#1A1A2E] hover:underline">
          Back to open house
        </Link>
      </div>);

  }

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#1A1A2E]">
      <header className="sticky top-0 z-20 border-b border-[#E4DCD2] bg-[#F6F1EA]/90 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          <Link
            to={backHref}
            className="p-2 rounded-full border border-[#E4DCD2] hover:bg-white"
            aria-label="Back to tour folders">
            
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#1A1A2E] font-semibold inline-flex items-center gap-1">
              <Lock className="w-3 h-3" /> Private album
            </p>
            {editingTitle ?
            <div className="mt-1 flex items-center gap-2">
                <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={120}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-[#E4DCD2] bg-white px-3 py-2 text-sm font-semibold text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:ring-1 focus:ring-[#1A1A2E]"
                placeholder="Album name" />
              
                <button
                type="button"
                disabled={savingTitle || !draftTitle.trim()}
                onClick={handleSaveTitle}
                className="inline-flex items-center justify-center rounded-lg bg-[#1A1A2E] p-2 text-[#F6F1EA] disabled:opacity-50"
                aria-label="Save album name">
                
                  {savingTitle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                </button>
                <button
                type="button"
                disabled={savingTitle}
                onClick={() => {
                  setDraftTitle(album.title || '');
                  setEditingTitle(false);
                }}
                className="inline-flex items-center justify-center rounded-lg border border-[#E4DCD2] p-2 text-[#6F6A63] hover:bg-white disabled:opacity-50"
                aria-label="Cancel editing album name">
                
                  <X className="w-4 h-4" />
                </button>
              </div> :

            <div className="mt-1 flex items-center gap-2">
                <h1 className="min-w-0 flex-1 text-lg font-semibold truncate">{album.title || 'My private album'}</h1>
                <button
                type="button"
                onClick={() => {
                  setDraftTitle(album.title || '');
                  setEditingTitle(true);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[#E4DCD2] px-2.5 py-1 text-xs text-[#6F6A63] hover:bg-white">
                
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>
            }
          </div>
          <button
            type="button"
            onClick={() => shareLink(buildAlbumShareUrl(token, albumToken), { title: album?.title || 'My album' })}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[#E4DCD2] px-3 py-1.5 text-xs text-[#6F6A63] hover:bg-white"
            title="Share album">
            
            <Share className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <Link
            to={dashboardHref}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[#E4DCD2] px-3 py-1.5 text-xs text-[#6F6A63] hover:bg-white hidden"
            title="Buyer dashboard">
            
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">My homes</span>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pb-36 pt-5">
        <OpenHouseTourTimer key={albumToken} tour={album} accessToken={albumToken} />
        <div className="mb-4"><FolderMessageButton tour={{ album_id: album.id, title: album.title }} /></div>
        {photos.length === 0 ?
        <div className="rounded-3xl border border-dashed border-[#E4DCD2] bg-white px-6 py-16 text-center">
            <Lock className="w-10 h-10 mx-auto text-[#8A847C] mb-3" />
            <p className="text-base font-medium">Your private album is empty</p>
            <p className="text-sm text-[#8A847C] mt-1">Photos you add here stay off the public wall.</p>
          </div> :

        <div className="columns-2 sm:columns-3 gap-3 space-y-3">
            {photos.map((photo) =>
          <OpenHousePhotoCard
            key={photo.id}
            photo={photo}
            visibility="private"
            canManageVisibility
            canDelete
            onOpen={openLightbox}
            albumAccessToken={albumToken}
            onMakePublic={async (p) => {
              try {
                await handleMakePublic(p);
              } catch (err) {
                toast({
                  title: 'Could not make public',
                  description: err?.message || 'Please try again.',
                  variant: 'destructive'
                });
              }
            }}
            onDelete={async (p) => {
              try {
                await handleDelete(p);
              } catch (err) {
                toast({
                  title: 'Could not delete photo',
                  description: err?.message || 'Please try again.',
                  variant: 'destructive'
                });
              }
            }} />

          )}
          </div>
        }
      </main>

      {lightboxPhoto ?
      <OpenHousePhotoLightbox
        photo={lightboxPhoto}
        photos={photos}
        onNavigate={navigateLightbox}
        onClose={closeLightbox}
        canComment
        albumAccessToken={albumToken}
        visibilityLabel="Private"
        onCommentPosted={() => {
          if (!receiverMode) return;
          try {
            if (sessionStorage.getItem(phoneSubmittedKey) === '1') return;
            if (sessionStorage.getItem(repliedKey) === '1') return;
            sessionStorage.setItem(repliedKey, '1');
          } catch {/* ignore */}
          closeLightbox();
          setMandatoryPhone(true);
        }}
        onPhotoUpdated={(updated) => {
          const next = { ...updated, source: 'album', visibility: 'private' };
          setLightboxPhoto(next);
          setPhotoHash(next);
          setPhotos((prev) => prev.map((p) => p.id === updated.id ? { ...p, ...updated } : p));
        }} /> :

      null}

      {activeNote && <OpenHouseNoteDetailModal note={activeNote} openHouseId={album?.open_house_id}
        album={{ ...album, access_token: albumToken }} attachedMedia={photos.filter((p) => p.parent_note_id === activeNote.id)}
        onClose={() => setActiveNote(null)} onMediaChanged={refreshPhotos} />}

      <OpenHousePhoneCaptureModal
        open={mandatoryPhone}
        mandatory
        token={token}
        albumToken={albumToken}
        variant="tour_complete"
        onClose={() => setMandatoryPhone(false)}
        onSubmitted={() => {
          setMandatoryPhone(false);
          try {sessionStorage.setItem(phoneSubmittedKey, '1');} catch {/* ignore */}
        }} />
      

      <OpenHouseNoteComposer openHouseId={album.open_house_id}
        album={{ ...album, access_token: albumToken }} buyerName={buyerName} open={noteOpen}
        onOpenChange={setNoteOpen} onNoteAdded={refreshPhotos} />
      <OpenHouseAlbumCaptureBar uploading={uploading} onNote={() => setNoteOpen(true)}
        onFiles={handleFiles} cameraRef={cameraRef} videoRef={videoRef} galleryRef={galleryRef} />
    </div>);

}