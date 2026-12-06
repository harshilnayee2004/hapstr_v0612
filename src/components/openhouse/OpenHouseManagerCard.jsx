import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Camera, ExternalLink, ImagePlus, Loader2, MessageSquare, Play, QrCode, Trash2, Users, Video } from 'lucide-react';
import { ensureActiveOpenHouse, findActiveOpenHouse, listRealtorOpenHouseActivity } from '@/lib/openHouseApi';
import { openHousePath } from '@/lib/openHouseNavigation';
import { displayablePhotoUrl, ensureListingCoverUrl, resolveListingCoverUrl } from '@/lib/propertyPhotos';
import { listingDisplayTitle } from '@/lib/listingDetails';
import OpenHouseShareModal from '@/components/openhouse/OpenHouseShareModal';
import OpenHouseMediaModal from '@/components/openhouse/OpenHouseMediaModal';
import { toast } from '@/components/ui/use-toast';

const POLL_MS = 10000;

function isVideo(p) {
  if (p?.media_type === 'video') return true;
  return /\.(mp4|mov|avi|webm|mkv|m4v|ogg)(\?|$)/i.test(p?.image_url || p?.file_uri || '');
}

function isMedia(p) {
  return Boolean(p?.image_url || p?.file_uri || p?.media_type === 'image' || p?.media_type === 'video');
}

export default function OpenHouseManagerCard({ showcase, onDelete, isDeleting = false }) {
  const [openHouse, setOpenHouse] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const activityBase = '/app/open-houses';

  const loadPhotos = useCallback(async (ohId) => {
    if (!ohId) {
      setPhotos([]);
      return;
    }
    try {
      const data = await listRealtorOpenHouseActivity(ohId, { limit: 100 });
      setPhotos(Array.isArray(data?.photos) ? data.photos : []);
    } catch {
      // keep existing on poll failure
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const oh = await findActiveOpenHouse(showcase?.id);
        if (cancelled) return;
        setOpenHouse(oh || null);
        if (oh) await loadPhotos(oh.id);
      } catch {
        // ignore — leave card in "not started" state
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [showcase?.id, loadPhotos]);

  // Realtime poll for buyer activity while the open house is live.
  useEffect(() => {
    if (!openHouse?.id || openHouse.status !== 'active') return undefined;
    const id = setInterval(() => loadPhotos(openHouse.id), POLL_MS);
    return () => clearInterval(id);
  }, [openHouse?.id, openHouse?.status, loadPhotos]);

  const photoCount = useMemo(
    () => photos.filter((p) => isMedia(p) && !isVideo(p)).length,
    [photos],
  );
  const videoCount = useMemo(
    () => photos.filter((p) => isVideo(p)).length,
    [photos],
  );
  const noteCount = useMemo(
    () => photos.filter((p) => !isMedia(p)).length
      + photos.reduce((sum, p) => sum + (Array.isArray(p.comments) ? p.comments.length : 0), 0),
    [photos],
  );
  const previewMedia = useMemo(
    () => photos.filter((p) => p.image_url && !isVideo(p)).slice(0, 6),
    [photos],
  );

  const handleStart = async () => {
    setStarting(true);
    try {
      const oh = await ensureActiveOpenHouse(showcase);
      setOpenHouse(oh);
      await loadPhotos(oh.id);
      toast({ title: 'Open house started', description: 'Your QR code is ready to print.' });
    } catch (err) {
      toast({
        title: 'Could not start open house',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setStarting(false);
    }
  };

  const handleUpdated = (updated) => {
    setOpenHouse((prev) => (prev ? { ...prev, ...updated } : prev));
  };

  const handleMediaUpdated = (updatedShowcase, updatedOpenHouse) => {
    setOpenHouse((prev) => (prev ? { ...prev, ...updatedOpenHouse } : prev));
  };

  const isActive = openHouse?.status === 'active';
  const isEnded = openHouse?.status === 'ended';
  const directCover = resolveListingCoverUrl(showcase);
  const { data: ensuredCover = '' } = useQuery({
    queryKey: ['listing-cover', showcase?.id, showcase?.thumbnail_url, showcase?.mls_link],
    queryFn: () => ensureListingCoverUrl(showcase),
    enabled: Boolean(showcase?.id) && !directCover,
    staleTime: 5 * 60_000,
  });
  const coverUrl = displayablePhotoUrl(directCover || ensuredCover);
  const headline = listingDisplayTitle(showcase);

  return (
    <>
      <div className="bg-card border border-border/60 rounded-xl overflow-hidden flex flex-col">
        <div className={`${coverUrl ? "aspect-[16/10]" : "h-24"} bg-secondary overflow-hidden`}>
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={headline}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              <Camera className="w-8 h-8" />
            </div>
          )}
        </div>

        <div className="p-4 flex-1 flex flex-col gap-3">
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-foreground truncate">
                {headline}
              </h3>
              {loading ? (
                <span className="inline-block h-5 w-16 shrink-0 animate-pulse rounded-full bg-slate-200" />
              ) : openHouse ? (
                <span className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-600'
                    : 'bg-amber-500/15 text-amber-700'
                }`}>
                  {isActive ? 'Live' : 'Ended'}
                </span>
              ) : (
                <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                  Not started
                </span>
              )}
            </div>
            {showcase.address ? (
              <p className="text-xs text-muted-foreground truncate mt-0.5">{showcase.address}</p>
            ) : null}
          </div>

          {openHouse ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {new Set(photos.map((p) => p.buyer_name || 'Anonymous')).size} visitor
                {new Set(photos.map((p) => p.buyer_name || 'Anonymous')).size === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5" />
                {photoCount} photo{photoCount === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5" />
                {videoCount} video{videoCount === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />
                {noteCount} note{noteCount === 1 ? '' : 's'}
              </span>
            </div>
          ) : null}

          {previewMedia.length > 0 ? (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {previewMedia.map((p) => (
                <div
                  key={p.id}
                  className="w-12 h-12 rounded-lg overflow-hidden bg-secondary shrink-0 border border-border/40"
                >
                  <img src={p.image_url} alt="" className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          ) : null}

          {/* Daisy fix: one clear primary, a quiet row of three, and Delete set apart (was 5 equal buttons). */}
          <div className="mt-auto flex flex-col gap-2">
            {!openHouse ? (
              <button
                type="button"
                onClick={handleStart}
                disabled={starting || loading}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60"
              >
                {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                Start open house
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90"
                >
                  <QrCode className="w-4 h-4" />
                  QR & link
                </button>
                <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setMediaOpen(true)}
                  className="inline-flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg border border-border px-1 py-1.5 text-[12px] font-medium hover:bg-secondary"
                >
                  <ImagePlus className="w-4 h-4" />
                  Media
                </button>
                <Link
                  to={`${activityBase}/${openHouse.id}`}
                  className="inline-flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg border border-border px-1 py-1.5 text-[12px] font-medium hover:bg-secondary"
                >
                  <Users className="w-4 h-4" />
                  Activity
                </Link>
                <Link
                  to={openHousePath(openHouse.share_token, { utmSource: 'realtor' })}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg border border-border px-1 py-1.5 text-[12px] font-medium hover:bg-secondary"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open wall
                </Link>
                </div>
              </>
            )}
            {onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(showcase)}
                disabled={isDeleting || starting}
                className="inline-flex min-h-[40px] items-center gap-1.5 self-end rounded-lg px-2 text-[13px] font-medium text-slate-500 hover:text-destructive hover:bg-destructive/10 disabled:opacity-60"
                title="Delete listing"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete listing
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {shareOpen && openHouse ? (
        <OpenHouseShareModal
          openHouse={openHouse}
          showcase={showcase}
          onClose={() => setShareOpen(false)}
          onUpdated={handleUpdated}
        />
      ) : null}

      {mediaOpen && openHouse ? (
        <OpenHouseMediaModal
          openHouse={openHouse}
          showcase={showcase}
          onClose={() => setMediaOpen(false)}
          onUpdated={handleMediaUpdated}
        />
      ) : null}
    </>
  );
}