import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Camera,
  ExternalLink,
  Loader2,
  MessageCircle,
  QrCode,
  StickyNote,
  Users,
  Video,
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { listRealtorOpenHouseActivity } from '@/lib/openHouseApi';
import { listingDisplayTitle } from '@/lib/listingDetails';
import { openHousePath } from '@/lib/openHouseNavigation';
import OpenHouseShareModal from '@/components/openhouse/OpenHouseShareModal';
import { toast } from '@/components/ui/use-toast';
import { ToastAction } from '@/components/ui/toast';

const POLL_MS = 10000;
const ACTIVE_WINDOW_MS = 15 * 60 * 1000;

function isVideo(p) {
  if (p?.media_type === 'video') return true;
  return /\.(mp4|mov|avi|webm|mkv|m4v|ogg)(\?|$)/i.test(p?.image_url || p?.file_uri || '');
}

function isMedia(p) {
  return Boolean(p?.image_url || p?.file_uri || p?.media_type === 'image' || p?.media_type === 'video');
}

function isTextNote(p) {
  return !isMedia(p);
}

function timeOf(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

export default function OpenHouseActivity() {
  const { id } = useParams();
  const [openHouse, setOpenHouse] = useState(null);
  const [showcase, setShowcase] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBuyer, setSelectedBuyer] = useState(null);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const [listingLeads, setListingLeads] = useState([]);

  const loadPhotos = useCallback(async (ohId) => {
    if (!ohId) return;
    try {
      const data = await listRealtorOpenHouseActivity(ohId, { limit: 500 });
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
        const oh = await base44.entities.OpenHouse.get(id);
        if (cancelled) return;
        setOpenHouse(oh || null);
        if (oh?.showcase_id) {
          try {
            const rows = await base44.entities.Showcase.filter({ id: oh.showcase_id }, '-created_date', 1);
            if (!cancelled) setShowcase(rows?.[0] || null);
          } catch {
            // ignore
          }
          try {
            const leads = await base44.entities.BuyerLead.filter(
              { showcase_id: oh.showcase_id },
              '-last_activity',
              200,
            );
            if (!cancelled) setListingLeads(Array.isArray(leads) ? leads : []);
          } catch {
            if (!cancelled) setListingLeads([]);
          }
        }
        await loadPhotos(id);
      } catch {
        if (!cancelled) setOpenHouse(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, loadPhotos]);

  useEffect(() => {
    if (!openHouse?.id) return undefined;
    const t = setInterval(() => loadPhotos(openHouse.id), POLL_MS);
    return () => clearInterval(t);
  }, [openHouse?.id, loadPhotos]);

  const buyers = useMemo(() => {
    const map = new Map();
    for (const p of photos) {
      const name = p.buyer_name || 'Anonymous';
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(p);
    }
    const now = Date.now();
    return Array.from(map.entries())
      .map(([name, items]) => {
        const sorted = [...items].sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
        const joined = sorted[0]?.created_date;
        const last = sorted[sorted.length - 1]?.created_date;
        const photoCount = items.filter((p) => isMedia(p) && !isVideo(p)).length;
        const videoCount = items.filter((p) => isVideo(p)).length;
        const noteCount =
          items.filter((p) => isTextNote(p)).length +
          items.reduce((sum, p) => sum + (Array.isArray(p.comments) ? p.comments.length : 0), 0);
        const active = Boolean(last) && now - new Date(last).getTime() < ACTIVE_WINDOW_MS;
        const albumIds = new Set(items.map((p) => p.album_id).filter(Boolean));
        const lead =
          listingLeads.find((l) => l.last_qr_album_id && albumIds.has(l.last_qr_album_id)) ||
          listingLeads.find((l) => l.email && l.lead_name && l.lead_name === name) ||
          listingLeads.find((l) => l.email && name.includes(l.email)) ||
          null;
        return {
          name,
          items: sorted,
          joined,
          last,
          photoCount,
          videoCount,
          noteCount,
          active,
          email: lead?.email || null,
          messageHref:
            lead?.email && openHouse?.showcase_id
              ? `/app/messages?showcase=${encodeURIComponent(openHouse.showcase_id)}&buyer=${encodeURIComponent(lead.email)}`
              : null,
        };
      })
      .sort((a, b) => new Date(b.last) - new Date(a.last));
  }, [photos, listingLeads, openHouse?.showcase_id]);

  const selectedItems = useMemo(() => {
    if (!selectedBuyer) return [];
    return buyers.find((b) => b.name === selectedBuyer)?.items || [];
  }, [selectedBuyer, buyers]);

  const visitorCount = buyers.length;
  const activeNow = buyers.filter((b) => b.active).length;
  const isActive = openHouse?.status === 'active';
  const isEnded = openHouse?.status === 'ended';
  const lastActivityAt = useMemo(() => {
    if (!photos.length) return null;
    let latest = 0;
    for (const p of photos) {
      const t = Date.parse(p.created_date || p.updated_date || '');
      if (Number.isFinite(t) && t > latest) latest = t;
    }
    return latest || null;
  }, [photos]);

  function formatAgo(ts) {
    if (!ts) return null;
    const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (mins < 1) return 'just now';
    if (mins === 1) return '1 min ago';
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours === 1) return '1 hour ago';
    if (hours < 48) return `${hours} hours ago`;
    return new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  const handleEndOrReactivate = async () => {
    if (!openHouse?.id) return;
    setEnding(true);
    try {
      const nextStatus = isEnded ? 'active' : 'ended';
      const updated = await base44.entities.OpenHouse.update(openHouse.id, { status: nextStatus });
      setOpenHouse(updated || { ...openHouse, status: nextStatus });
      if (nextStatus === 'ended') {
        // Daisy fix: ending is a one-tap action now, so give a quick way back.
        const endedId = openHouse.id;
        toast({
          title: 'Open house ended',
          description: 'Buyers can no longer post to the wall.',
          action: (
            <ToastAction
              altText="Undo end open house"
              onClick={async () => {
                try {
                  const back = await base44.entities.OpenHouse.update(endedId, { status: 'active' });
                  setOpenHouse((prev) => back || { ...prev, status: 'active' });
                  toast({ title: 'Open house reactivated' });
                } catch (undoErr) {
                  toast({ title: 'Could not undo', description: undoErr?.message || 'Use Reactivate instead.', variant: 'destructive' });
                }
              }}
            >
              Undo
            </ToastAction>
          ),
        });
      } else {
        toast({ title: 'Open house reactivated' });
      }
    } catch (err) {
      toast({
        title: isEnded ? 'Could not reactivate' : 'Could not end open house',
        description: err?.message || 'Sign in as the listing owner to manage status.',
        variant: 'destructive',
      });
    } finally {
      setEnding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-6">
        <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
        <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
        <div className="grid grid-cols-3 gap-2">
          <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
        </div>
        <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }

  if (!openHouse) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-muted-foreground">Open house not found.</p>
        <Link to="/app/open-houses" className="mt-2 inline-block text-sm text-primary hover:underline">
          Back to Open Houses
        </Link>
      </div>
    );
  }

  const title = listingDisplayTitle(showcase, openHouse.title || 'Open House');
  const address = showcase?.address && showcase.address !== title ? showcase.address : '';
  const guestPreviewPath = openHousePath(openHouse.share_token, { utmSource: 'realtor_preview' });

  return (
    // Daisy fix: the shell already shows "‹ Open houses" (top bar / back row), so the second inner back link is gone.
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6 md:px-8 md:py-7">

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-foreground">{title}</h1>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-600'
                  : isEnded
                    ? 'bg-amber-500/15 text-amber-700'
                    : 'bg-secondary text-muted-foreground'
              }`}
            >
              {isActive ? 'Live' : isEnded ? 'Ended' : 'Draft'}
            </span>
          </div>
          {address ? <p className="mt-0.5 text-sm text-muted-foreground">{address}</p> : null}
          <p className="mt-1 text-xs text-muted-foreground">
            {lastActivityAt
              ? `Last activity ${formatAgo(lastActivityAt)} · refreshes every ${POLL_MS / 1000}s`
              : isActive
                ? `No scans yet · Preview as guest to test the buyer wall · refreshes every ${POLL_MS / 1000}s`
                : `Buyer activity refreshes every ${POLL_MS / 1000}s`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <QrCode className="h-4 w-4" />
            QR & link
          </button>
          {guestPreviewPath ? (
            <a
              href={guestPreviewPath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-secondary"
            >
              <ExternalLink className="h-4 w-4" />
              Preview as guest
            </a>
          ) : null}
          <button
            type="button"
            onClick={handleEndOrReactivate}
            disabled={ending}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold disabled:opacity-60 ${
              isEnded
                ? 'border border-border text-foreground hover:bg-secondary'
                : 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
            }`}
          >
            {ending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isEnded ? 'Reactivate' : 'End open house'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Visitors</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{visitorCount}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Buyers with activity</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Active now</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600">{activeNow}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Last 15 minutes</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Photos</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            {photos.filter((p) => isMedia(p) && !isVideo(p)).length}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Notes</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
            {photos.filter((p) => isTextNote(p)).length}
          </p>
        </div>
      </div>

      {buyers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 p-12 text-center">
          <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">No visitor activity yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Share the QR code at your open house. When buyers add photos or notes, they show up here.
            Use Preview as guest to check the buyer wall before anyone scans.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <QrCode className="h-4 w-4" />
              Show QR & link
            </button>
            {guestPreviewPath ? (
              <a
                href={guestPreviewPath}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary"
              >
                <ExternalLink className="h-4 w-4" />
                Preview as guest
              </a>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-2">
            {buyers.map((b) => (
              <button
                key={b.name}
                type="button"
                onClick={() => setSelectedBuyer(b.name)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  selectedBuyer === b.name
                    ? 'border-primary bg-primary/5'
                    : 'border-border/60 bg-card hover:bg-secondary'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold text-foreground">{b.name}</p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      b.active ? 'bg-emerald-500/15 text-emerald-600' : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    {b.active ? 'Active now' : 'Idle'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Joined {timeOf(b.joined)}</p>
                <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Camera className="h-3.5 w-3.5" /> {b.photoCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Video className="h-3.5 w-3.5" /> {b.videoCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <StickyNote className="h-3.5 w-3.5" /> {b.noteCount}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">Last activity {timeOf(b.last)}</p>
                {b.messageHref ? (
                  <Link
                    to={b.messageHref}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-secondary"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Message
                  </Link>
                ) : (
                  <p className="mt-2 text-[10px] text-muted-foreground">Message available after buyer signs in</p>
                )}
              </button>
            ))}
          </div>

          <div className="lg:col-span-3">
            {!selectedBuyer ? (
              <div className="rounded-xl border border-dashed border-border/60 p-10 text-center text-sm text-muted-foreground">
                Select a buyer to view their photos, videos, and notes.
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-border/60 bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-foreground">{selectedBuyer}&apos;s activity</h2>
                  {buyers.find((b) => b.name === selectedBuyer)?.messageHref ? (
                    <Link
                      to={buyers.find((b) => b.name === selectedBuyer).messageHref}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Message
                    </Link>
                  ) : null}
                </div>
                {selectedItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No media yet.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {selectedItems.map((p) => (
                      <div
                        key={p.id}
                        className="min-h-[96px] overflow-hidden rounded-lg border border-border/40 bg-secondary"
                      >
                        {p.image_url ? (
                          isVideo(p) ? (
                            <video
                              src={p.image_url}
                              className="h-24 w-full object-cover"
                              controls
                              muted
                              playsInline
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(p.image_url)}
                              className="block w-full"
                            >
                              <img
                                src={p.image_url}
                                alt={p.caption || ''}
                                className="h-24 w-full object-cover"
                              />
                            </button>
                          )
                        ) : (
                          <div className="h-24 overflow-hidden p-2">
                            <p className="line-clamp-4 text-xs text-foreground/80">{p.caption || 'Note'}</p>
                          </div>
                        )}
                        {Array.isArray(p.comments) && p.comments.length > 0 ? (
                          <div className="space-y-0.5 border-t border-border/30 px-2 py-1">
                            {p.comments.slice(0, 2).map((c) => (
                              <p
                                key={c.id || `${c.text}-${c.created_at}`}
                                className="line-clamp-1 text-[10px] text-muted-foreground"
                              >
                                {c.text}
                              </p>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {lightboxUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <img src={lightboxUrl} alt="" className="max-h-full max-w-full rounded-lg" />
        </div>
      ) : null}

      {shareOpen ? (
        <OpenHouseShareModal
          openHouse={openHouse}
          showcase={showcase}
          onClose={() => setShareOpen(false)}
          onUpdated={(updated) => setOpenHouse((prev) => (prev ? { ...prev, ...updated } : prev))}
        />
      ) : null}
    </div>
  );
}
