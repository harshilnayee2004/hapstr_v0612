import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Loader2, StickyNote, Video } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { listRealtorOpenHouseActivity } from '@/lib/openHouseApi';
import { matchesBuyerTourMedia } from '@/lib/realtorMediaMirror';

const POLL_MS = 8000;

function isVideo(p) {
  if (p?.media_type === 'video') return true;
  return /\.(mp4|mov|avi|webm|mkv|m4v|ogg)(\?|$)/i.test(p?.image_url || p?.file_uri || '');
}

function isMedia(p) {
  return Boolean(p?.image_url || p?.file_uri || p?.media_type === 'image' || p?.media_type === 'video');
}

/**
 * Realtor view of a buyer's open-house photos, videos, and notes for the
 * selected listing. Polls while the panel is open so a QR capture shows up
 * as soon as it is saved.
 */
export default function BuyerTourMedia({ lead, showcase, isDemo = false }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const showcaseId = showcase?.id || lead?.showcase_id;
  const leadRef = useRef(lead);
  const requestRef = useRef(0);
  useEffect(() => {
    leadRef.current = lead;
  }, [lead]);

  const load = useCallback(async (initial) => {
    if (isDemo || !showcaseId) {
      setItems([]);
      return;
    }
    const requestId = ++requestRef.current;
    if (initial) setLoading(true);
    try {
      let currentLead = leadRef.current;
      if (currentLead?.id) {
        try {
          const fresh = await base44.entities.BuyerLead.filter({ id: currentLead.id }, '-created_date', 1);
          if (fresh?.[0]) currentLead = { ...currentLead, ...fresh[0] };
        } catch {
          // keep the lead already on screen
        }
      }
      const openHouses = await base44.entities.OpenHouse.filter(
        { showcase_id: showcaseId },
        '-created_date',
        10,
      );
      const all = [];
      for (const oh of openHouses || []) {
        if (!oh?.id) continue;
        try {
          const data = await listRealtorOpenHouseActivity(oh.id, { limit: 200 });
          (data?.photos || []).forEach((p) => all.push(p));
        } catch {
          // skip open houses we cannot read
        }
      }
      if (requestId !== requestRef.current) return;
      setItems(all.filter((p) => matchesBuyerTourMedia(p, currentLead)));
    } catch {
      if (requestId !== requestRef.current) return;
      if (initial) setItems([]);
    } finally {
      if (requestId === requestRef.current && initial) setLoading(false);
    }
  }, [isDemo, showcaseId]);

  useEffect(() => {
    if (isDemo || !showcaseId) {
      setItems([]);
      return undefined;
    }
    load(true);
    const timer = setInterval(() => load(false), POLL_MS);
    return () => clearInterval(timer);
  }, [isDemo, showcaseId, lead?.id, load]);

  const counts = useMemo(() => {
    const photos = items.filter((p) => isMedia(p) && !isVideo(p)).length;
    const videos = items.filter((p) => isVideo(p)).length;
    const notes = items.filter((p) => !isMedia(p)).length
      + items.reduce((sum, p) => sum + (Array.isArray(p.comments) ? p.comments.length : 0), 0);
    return { photos, videos, notes };
  }, [items]);

  if (isDemo) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5" /> Open house media
        </h3>
        <p className="text-xs text-muted-foreground">Buyer tour media is available in a live workspace.</p>
      </div>
    );
  }

  if (!showcaseId) return null;

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5" /> Open house media
        </h3>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><Camera className="w-3 h-3" />{counts.photos}</span>
          <span className="inline-flex items-center gap-1"><Video className="w-3 h-3" />{counts.videos}</span>
          <span className="inline-flex items-center gap-1"><StickyNote className="w-3 h-3" />{counts.notes}</span>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-xs text-muted-foreground">No photos, videos, or notes from this buyer yet.</p>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {items.map((p) => (
            <div key={p.id} className="rounded-lg overflow-hidden border border-border/40 bg-secondary min-h-[88px]">
              {p.image_url ? (
                isVideo(p) ? (
                  <video src={p.image_url} className="w-full h-20 object-cover" controls muted playsInline />
                ) : (
                  <button type="button" onClick={() => setLightboxUrl(p.image_url)} className="block w-full">
                    <img src={p.image_url} alt={p.caption || ''} className="w-full h-20 object-cover" />
                  </button>
                )
              ) : (
                <div className="p-2 h-20 overflow-hidden">
                  <p className="text-[11px] text-foreground/80 line-clamp-4">{p.caption || 'Note'}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {lightboxUrl ? (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4" onClick={() => setLightboxUrl(null)}>
          <img src={lightboxUrl} alt="" className="max-w-full max-h-full rounded-lg" />
        </div>
      ) : null}
    </div>
  );
}
