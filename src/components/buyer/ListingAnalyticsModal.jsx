import { useCallback, useEffect, useRef, useState } from "react";
import { X, Eye, Users, Clock, TrendingUp, Star, Heart, ExternalLink, Share2, Link2, Copy, Check, MousePointerClick, MessageSquare, ThumbsUp, ThumbsDown, Lightbulb, Loader2, ChevronRight, ImagePlus, Flame, Box } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { listClassicWorkspaceComments } from "@/lib/classicWorkspaceApi";
import { buyerViewUrl } from "@/lib/buyerViewNavigation";
import { cleanListingText, listingDisplayTitle } from "@/lib/listingDetails";
import { resolveListingCoverUrl } from "@/lib/propertyPhotos";
import HapstrLogo from "@/components/brand/HapstrLogo";
import IntentBadge from "../IntentBadge";
import StatusBadge from "../StatusBadge";
import SmartModelViewer from "../showcase/SmartModelViewer";

function fmt(sec) {
  if (!sec) return "—";
  if (sec < 60) return `${Math.round(sec)}s`;
  return `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}s`;
}

const SOURCE_COLORS = {
  Instagram: "text-pink-400",
  Facebook: "text-blue-400",
  TikTok: "text-purple-400",
  LinkedIn: "text-sky-400",
  WhatsApp: "text-green-400",
  Google: "text-yellow-400",
};

export default function ListingAnalyticsModal({ showcase, buyers, onClose, onSelectBuyer }) {
  const [activeTab, setActiveTab] = useState("buyers");
  const [lightboxImg, setLightboxImg] = useState(null);
  const [roomInsights, setRoomInsights] = useState(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  const { data: spatialCommentResult, isLoading: spatialLoading } = useQuery({
    queryKey: ["workspace-comments", showcase?.id],
    queryFn: () => listClassicWorkspaceComments({
      showcase_id: showcase.id,
      sort: "-created_date",
      limit: 500,
    }),
    enabled: !!showcase?.id,
  });
  const spatialComments = spatialCommentResult?.comments ?? [];

  const { data: invites = [] } = useQuery({
    queryKey: ["workspace-invites", showcase?.id],
    queryFn: () => base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: showcase.id }, "-created_date", 200),
    enabled: !!showcase?.id,
  });

  const { data: designIdeas = [], isLoading: photosLoading } = useQuery({
    queryKey: ["design-ideas", showcase?.id],
    queryFn: () => base44.entities.DesignIdea.filter({ showcase_id: showcase.id }, "-created_date", 100),
    enabled: !!showcase?.id,
  });

  const { data: trackableLinks = [], isLoading: linksLoading } = useQuery({
    queryKey: ["trackable-links", showcase?.id],
    queryFn: () => base44.entities.TrackableLink.filter({ showcase_id: showcase.id }, "-click_count", 100),
    enabled: !!showcase?.id,
  });

  const tabCountsLoading = spatialLoading || photosLoading || linksLoading;
  const panelRef = useRef(null);
  const closeBtnRef = useRef(null);

  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    const prevFocus = document.activeElement;
    const panel = panelRef.current;
    closeBtnRef.current?.focus();

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const nodes = panel.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!nodes.length) return;
      const list = Array.from(nodes);
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
    };
  }, [handleClose]);

  const CountChip = ({ loading }) => (
    loading
      ? <span className="inline-block h-3 w-4 rounded bg-muted-foreground/20 animate-pulse align-middle" aria-hidden />
      : null
  );

  const [copiedLink, setCopiedLink] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const qc = useQueryClient();
  const copyTrackableUrl = (link) => {
    const url = buyerViewUrl(link.showcase_token, { slug: link.slug });
    navigator.clipboard.writeText(url);
    setCopiedLink(link.id);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  if (!showcase) return null;

  const headline = listingDisplayTitle(showcase);
  const address = cleanListingText(showcase.address);
  const price = cleanListingText(showcase.price);
  const description = cleanListingText(showcase.description);
  const mlsLink = cleanListingText(showcase.mls_link);
  const showAddress = address && address !== headline;
  const beds = showcase.beds != null && String(showcase.beds) !== "null" ? showcase.beds : null;
  const baths = showcase.baths != null && String(showcase.baths) !== "null" ? showcase.baths : null;
  const sqft = showcase.sqft != null && String(showcase.sqft) !== "null" ? showcase.sqft : null;
  const detailBits = [
    beds != null ? `${beds} bd` : null,
    baths != null ? `${baths} ba` : null,
    sqft != null ? `${Number(sqft).toLocaleString()} sqft` : null,
  ].filter(Boolean);

  const totalViews = showcase.view_count || buyers.length || 0;
  const uniqueBuyers = buyers.length;
  const hotCount = buyers.filter(b => (b.buyer_intent_score || 0) >= 70).length;
  const avgScore = uniqueBuyers > 0
    ? Math.round(buyers.reduce((a, b) => a + (b.buyer_intent_score || 0), 0) / uniqueBuyers) : 0;
  const avgSession = uniqueBuyers > 0
    ? Math.round(buyers.reduce((a, b) => a + (b.session_duration || 0), 0) / uniqueBuyers) : 0;

  const totalFamilyInvited = invites.length;
  const workspaceCount = new Set(invites.map(i => i.invitee_email)).size;

  // Share breakdown — avoid fake 100% bars when there is no traffic yet
  const realtorShares = showcase.realtor_share_count || 0;
  const buyerShares = showcase.buyer_share_count || 0;
  const totalShares = realtorShares + buyerShares;
  const hasTrafficData = totalShares > 0 || totalViews > 0;
  const directSharePct = totalShares > 0 ? Math.round((realtorShares / totalShares) * 100) : 0;
  const registerPct = totalViews > 0 ? Math.round((uniqueBuyers / totalViews) * 100) : 0;
  const socialSharePct = totalShares > 0 ? Math.round((buyerShares / totalShares) * 100) : 0;
  const trafficPct = hasTrafficData
    ? Math.max(0, totalShares > 0 ? socialSharePct : Math.max(0, 100 - registerPct))
    : 0;

  // Social source breakdown from buyers
  const sourceCounts = buyers.reduce((acc, b) => {
    const src = b.first_touch_source || b.source || 'Other';
    acc[src] = (acc[src] || 0) + 1;
    return acc;
  }, {});
  const topSources = Object.entries(sourceCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  // Room intelligence: group spatial pins by room/attachment
  const pinComments = spatialComments.filter(c => c.pin_context != null);
  const roomCounts = pinComments.reduce((acc, c) => {
    const room = c.attachment || (c.pin_context === 'map' ? 'neighborhood' : 'general');
    if (!acc[room]) acc[room] = { count: 0, comments: [] };
    acc[room].count++;
    acc[room].comments.push(c.content);
    return acc;
  }, {});
  const sortedRooms = Object.entries(roomCounts).sort((a, b) => b[1].count - a[1].count);
  const hasRoomData = sortedRooms.length > 0;

  const generateInsights = async () => {
    if (loadingInsights || !hasRoomData) return;
    setLoadingInsights(true);
    const roomSummary = sortedRooms.map(([room, data]) =>
      `${room} (${data.count} mentions): ${data.comments.slice(0, 5).join(' | ')}`
    ).join('\n');
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a real estate analyst. Buyers have pinned comments on a property called "${headline}". Analyze these room-level buyer discussions and extract actionable insights for the realtor.\n\nRoom discussions:\n${roomSummary}\n\nProvide:\n1. Top 3-5 "Downsides" (concerns, complaints, renovation needs)\n2. Top 3-5 "Upsides" (things buyers love, marketing angles)\n3. One "Realtor Action" recommendation for each downside.\nBe concise and specific.`,
      response_json_schema: {
        type: "object",
        properties: {
          downsides: { type: "array", items: { type: "object", properties: { room: { type: "string" }, issue: { type: "string" }, action: { type: "string" } } } },
          upsides: { type: "array", items: { type: "object", properties: { room: { type: "string" }, highlight: { type: "string" } } } },
          summary: { type: "string" }
        }
      }
    });
    setRoomInsights(result);
    setLoadingInsights(false);
  };

  const photos = designIdeas.filter(d => d.image_url);
  const coverUrl = resolveListingCoverUrl(showcase, photos);
  const has3D = !!showcase.model_url;

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = "";
    if (!file || !showcase?.id) return;
    setUploadingPhoto(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.DesignIdea.create({
        showcase_id: showcase.id,
        title: file.name || "Uploaded photo",
        image_url: file_url,
        type: "upload",
      });
      if (!resolveListingCoverUrl(showcase)) {
        await base44.entities.Showcase.update(showcase.id, { thumbnail_url: file_url }).catch(() => null);
        qc.invalidateQueries({ queryKey: ["showcases"] });
      }
      qc.invalidateQueries({ queryKey: ["design-ideas", showcase.id] });
      qc.invalidateQueries({ queryKey: ["listing-cover-photos", showcase.id] });
    } catch {
      // ignore — keep upload button actionable for retry
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Share links stats
  const totalLinkClicks = trackableLinks.reduce((a, l) => a + (l.click_count || 0), 0);
  const totalLinkConversions = trackableLinks.reduce((a, l) => {
    const buyers_from_link = buyers.filter(b => b.traffic_source === l.slug).length;
    return a + buyers_from_link;
  }, 0);

  const tabs = [
    { id: "analytics", label: "Analytics" },
    {
      id: "buyers",
      label: (
        <>
          Buyers ({uniqueBuyers})
        </>
      ),
    },
    {
      id: "room-insights",
      label: (
        <>
          Room Insights{" "}
          {tabCountsLoading ? (
            <CountChip loading />
          ) : hasRoomData ? (
            `(${sortedRooms.length})`
          ) : (
            ""
          )}
        </>
      ),
    },
    {
      id: "shares",
      label: (
        <>
          Share Links{" "}
          {tabCountsLoading ? <CountChip loading /> : `(${trackableLinks.length})`}
        </>
      ),
    },
    {
      id: "photos",
      label: (
        <>
          Photos{" "}
          {tabCountsLoading ? <CountChip loading /> : `(${photos.length})`}
        </>
      ),
    },
    ...(has3D ? [{ id: "3d", label: "3D Model" }] : []),
  ];

  return (
  <>
    <style>{`
      @keyframes hapstr-listing-modal-in {
        from { opacity: 0; transform: translateX(-50%) scale(0.96); }
        to { opacity: 1; transform: translateX(-50%) scale(1); }
      }
      .hapstr-listing-modal-panel {
        animation: hapstr-listing-modal-in 240ms ease-out forwards;
        transform: translateX(-50%);
      }
      @media (prefers-reduced-motion: reduce) {
        .hapstr-listing-modal-panel { animation: none; }
      }
    `}</style>
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
      onClick={handleClose}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="listing-analytics-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="hapstr-listing-modal-panel bg-card border border-border/60 rounded-2xl w-full max-w-3xl shadow-2xl fixed left-1/2 top-[10vh] flex flex-col outline-none"
        style={{ height: "min(640px, 80vh)" }}
      >

        {/* Header */}
        <div className="shrink-0 bg-card border-b border-border/50 px-5 py-4 sm:px-6 flex items-start justify-between gap-3 rounded-t-2xl">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#EEF2F7] shrink-0 border border-border/50">
              {coverUrl ? (
                <img src={coverUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-b from-[#F8FAFC] to-[#E8EEF4] px-1.5 text-center">
                  <ImagePlus className="h-4 w-4 text-slate-400" />
                  <HapstrLogo height={14} variant="ink" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h2 id="listing-analytics-title" className="font-display font-bold text-foreground truncate">{headline}</h2>
              {showAddress ? (
                <p className="text-xs text-muted-foreground truncate">{address}</p>
              ) : null}
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                {price ? (
                  <p className="text-sm font-semibold text-primary tabular-nums">{price}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">Price not set</p>
                )}
                {detailBits.length > 0 ? (
                  <p className="text-xs text-muted-foreground">{detailBits.join(" · ")}</p>
                ) : null}
                {mlsLink ? (
                  <a
                    href={mlsLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-500 hover:text-blue-600 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" /> MLS Link
                  </a>
                ) : null}
              </div>
              {description ? (
                <p className="mt-1 max-w-md text-xs text-muted-foreground line-clamp-2">{description}</p>
              ) : null}
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleClose}
            className="p-2 rounded-lg hover:bg-secondary transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 flex min-h-[44px] gap-1 px-6 pt-3 border-b border-border/50 pb-0 overflow-x-auto">
          {tabs.map(tab => (
            <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 px-4 py-2 text-xs font-semibold rounded-t-lg transition-colors border-b-2 -mb-px whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-primary text-primary bg-primary/5"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 space-y-6">

          {/* Analytics Tab */}
          {activeTab === "analytics" && (
            <>
              {/* Stat grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { icon: Eye, label: "Total Views", value: totalViews, color: "text-blue-400", bg: "bg-blue-500/10" },
                  { icon: Users, label: "Unique Buyers", value: uniqueBuyers, color: "text-purple-400", bg: "bg-purple-500/10" },
                  { icon: TrendingUp, label: "Hot Leads", value: hotCount, color: "text-red-400", bg: "bg-red-500/10" },
                  { icon: Star, label: "Avg Intent", value: `${avgScore}%`, color: "text-yellow-400", bg: "bg-yellow-500/10" },
                  { icon: Clock, label: "Avg Session", value: fmt(avgSession), color: "text-green-400", bg: "bg-green-500/10" },
                  { icon: Users, label: "Family Invited", value: totalFamilyInvited, color: "text-pink-400", bg: "bg-pink-500/10" },
                  { icon: Share2, label: "Realtor Shares", value: realtorShares, color: "text-primary", bg: "bg-primary/10" },
                  { icon: Heart, label: "Buyer Shares", value: buyerShares, color: "text-emerald-400", bg: "bg-emerald-500/10" },
                ].map(({ icon: Icon, label, value, color, bg }) => (
                  <div key={label} className="bg-secondary/50 rounded-xl p-3 flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
                      <Icon className={`w-4 h-4 ${color}`} />
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">{label}</p>
                      <p className="text-sm font-bold text-foreground">{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Share & Traffic Ratios */}
              <div className="bg-secondary/40 rounded-xl p-4 space-y-3">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Traffic & Share Breakdown</p>
                {!hasTrafficData ? (
                  <div className="rounded-xl border border-dashed border-border/60 px-4 py-8 text-center">
                    <Share2 className="mx-auto mb-2 h-7 w-7 text-muted-foreground/30" />
                    <p className="text-sm text-muted-foreground">No traffic yet</p>
                    <p className="mt-1 text-xs text-muted-foreground/70">
                      Share this listing to see how buyers find it.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="text-center">
                        <p className="text-xs text-muted-foreground">Direct Share vs Register</p>
                        <p className="text-2xl font-bold text-primary">{directSharePct}%</p>
                        <p className="text-[10px] text-muted-foreground">{realtorShares} vs {uniqueBuyers}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-muted-foreground">Registered</p>
                        <p className="text-2xl font-bold text-emerald-500">{registerPct}%</p>
                        <p className="text-[10px] text-muted-foreground">{uniqueBuyers} of {totalViews}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-muted-foreground">Buyer / Social Shares</p>
                        <p className="text-2xl font-bold text-blue-500">{trafficPct}%</p>
                        <p className="text-[10px] text-muted-foreground">{buyerShares} buyer shares</p>
                      </div>
                    </div>

                    <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-secondary">
                      {directSharePct > 0 ? (
                        <div className="bg-primary transition-all" style={{ width: `${directSharePct}%` }} />
                      ) : null}
                      {registerPct > 0 ? (
                        <div className="bg-emerald-400 transition-all" style={{ width: `${registerPct}%` }} />
                      ) : null}
                      {trafficPct > 0 ? (
                        <div className="bg-blue-400 transition-all" style={{ width: `${trafficPct}%` }} />
                      ) : null}
                    </div>
                  </>
                )}
              </div>

              {/* Top Sources */}
              {topSources.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Top Traffic Sources</p>
                  <div className="space-y-1.5">
                    {topSources.map(([src, count]) => (
                      <div key={src} className="flex items-center gap-3">
                        <span className={`text-xs font-medium w-24 ${SOURCE_COLORS[src] || 'text-muted-foreground'}`}>{src}</span>
                        <div className="flex-1 bg-secondary rounded-full h-1.5">
                          <div className="bg-primary rounded-full h-1.5 transition-all"
                            style={{ width: `${Math.round((count / uniqueBuyers) * 100)}%` }} />
                        </div>
                        <span className="text-xs text-muted-foreground w-6 text-right">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Buyers Tab */}
          {activeTab === "buyers" && (
            <div className="space-y-3">
              {/* Summary chips */}
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs text-muted-foreground">{uniqueBuyers} buyer{uniqueBuyers !== 1 ? 's' : ''} viewed this listing</span>
                {hotCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 font-semibold">
                    <Flame className="w-3 h-3" /> {hotCount} Hot
                  </span>
                )}
                {totalFamilyInvited > 0 && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-pink-500/15 text-pink-400 font-semibold">
                    <Users className="w-3 h-3" /> {totalFamilyInvited} Family Invited
                  </span>
                )}
              </div>

              {buyers.length === 0 && (
                <div className="text-center py-12">
                  <Users className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No buyers yet</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Share this listing to start getting buyer activity.</p>
                </div>
              )}

              {buyers
                .sort((a, b) => (b.buyer_intent_score || 0) - (a.buyer_intent_score || 0))
                .map(buyer => {
                  const buyerInvites = invites.filter(i => {
                    // Match invites loosely — by email or collaborators_count signal
                    return i.showcase_id === showcase.id;
                  });
                  const hasWorkspace = (buyer.collaborators_count || 0) > 0;
                  const workspaceInviteCount = buyer.collaborators_count || 0;

                  return (
                    <button key={buyer.id}
                      onClick={() => { onClose(); onSelectBuyer(buyer); }}
                      className="w-full flex items-start gap-3 px-4 py-3.5 bg-secondary/40 border border-border/40 rounded-xl hover:border-primary/40 hover:bg-primary/5 transition-all text-left group/buyer">

                      {/* Avatar */}
                      <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold text-primary shrink-0 mt-0.5">
                        {(buyer.lead_name || "?")[0].toUpperCase()}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        {/* Name + badges */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-foreground group-hover/buyer:text-primary transition-colors">{buyer.lead_name || "Unknown"}</p>
                          <IntentBadge score={buyer.buyer_intent_score} />
                          <StatusBadge status={buyer.status} />
                          {hasWorkspace && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-pink-500/15 text-pink-400 font-semibold flex items-center gap-1">
                              <Users className="w-3 h-3" /> Family workspace · {workspaceInviteCount} member{workspaceInviteCount !== 1 ? 's' : ''}
                            </span>
                          )}
                          {(buyer.ai_chat_messages || 0) > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-500/15 text-blue-400 font-semibold inline-flex items-center gap-1">
                              <MessageSquare className="w-3 h-3" /> {buyer.ai_chat_messages} AI chats
                            </span>
                          )}
                        </div>

                        {/* Contact */}
                        <p className="text-xs text-muted-foreground">{buyer.email || buyer.phone || '—'}</p>

                        {/* Metrics row */}
                        <div className="flex items-center gap-4 flex-wrap text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {fmt(buyer.session_duration)} session
                          </span>
                          {buyer.session_duration > 0 && buyer.model_time_spent > 0 && (
                            <span className="flex items-center gap-1">
                              <Box className="w-3 h-3" /> {fmt(buyer.model_time_spent)} in 3D
                            </span>
                          )}
                          <span className={`font-medium ${SOURCE_COLORS[buyer.first_touch_source] || SOURCE_COLORS[buyer.source] || 'text-muted-foreground'}`}>
                            via {buyer.first_touch_source || buyer.source || 'Direct'}
                          </span>
                          {buyer.last_activity && (
                            <span>Last seen {new Date(buyer.last_activity).toLocaleDateString()}</span>
                          )}
                          {(buyer.listing_shares || 0) > 0 && (
                            <span className="text-emerald-400">↗ Shared {buyer.listing_shares}×</span>
                          )}
                        </div>
                      </div>

                      {/* Intent score */}
                      <div className="shrink-0 text-right">
                        <p className="text-lg font-bold text-primary">{buyer.buyer_intent_score || 0}</p>
                        <p className="text-[10px] text-muted-foreground">intent</p>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          {/* Room Insights Tab */}
          {activeTab === "room-insights" && (
            <div className="space-y-5">
              {!hasRoomData ? (
                <div className="text-center py-12">
                  <MessageSquare className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No spatial pins yet.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Buyers who drop pins on rooms or the map will generate data here.</p>
                </div>
              ) : (
                <>
                  {/* Room heatmap */}
                  <div>
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Most Discussed Rooms</p>
                    <div className="space-y-2">
                      {sortedRooms.map(([room, data], i) => {
                        const maxCount = sortedRooms[0][1].count;
                        const pct = Math.round((data.count / maxCount) * 100);
                        const isHot = data.count >= 2;
                        return (
                          <div key={room} className={`rounded-xl border p-3 ${isHot ? 'border-primary/30 bg-primary/5' : 'border-border/40 bg-secondary/30'}`}>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-foreground capitalize">{room.replace(/_/g, ' ')}</span>
                                {isHot && (
                                  <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-primary/20 text-primary font-bold">
                                    <Flame className="w-3 h-3" /> Hot
                                  </span>
                                )}
                              </div>
                              <span className="text-xs font-bold text-muted-foreground">{data.count} pin{data.count !== 1 ? 's' : ''}</span>
                            </div>
                            <div className="w-full bg-secondary rounded-full h-1.5 mb-2">
                              <div className={`rounded-full h-1.5 transition-all ${isHot ? 'bg-primary' : 'bg-muted-foreground/40'}`} style={{ width: `${pct}%` }} />
                            </div>
                            <div className="space-y-1">
                              {data.comments.slice(0, 3).map((comment, ci) => (
                                <p key={ci} className="text-xs text-muted-foreground italic">"{comment}"</p>
                              ))}
                              {data.comments.length > 3 && (
                                <p className="text-[10px] text-muted-foreground/60">+{data.comments.length - 3} more comments</p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* AI Insight CTA */}
                  {!roomInsights && (
                    <button
                      onClick={generateInsights}
                      disabled={loadingInsights}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-60"
                      style={{ boxShadow: '0 4px 20px rgba(255,61,139,0.3)' }}
                    >
                      {loadingInsights
                        ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing buyer feedback…</>
                        : <><Lightbulb className="w-4 h-4" /> Generate AI Realtor Insights</>
                      }
                    </button>
                  )}

                  {/* AI Insights Results */}
                  {roomInsights && (
                    <div className="space-y-4">
                      {roomInsights.summary && (
                        <div className="bg-secondary/50 rounded-xl p-3 border border-border/40">
                          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">Summary</p>
                          <p className="text-sm text-foreground">{roomInsights.summary}</p>
                        </div>
                      )}

                      {/* Downsides */}
                      {roomInsights.downsides?.length > 0 && (
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <ThumbsDown className="w-4 h-4 text-red-400" />
                            <p className="text-xs font-bold text-red-400 uppercase tracking-wider">Buyer Concerns — Address These</p>
                          </div>
                          <div className="space-y-2">
                            {roomInsights.downsides.map((d, i) => (
                              <div key={i} className="bg-red-500/5 border border-red-500/20 rounded-xl p-3">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-500/15 text-red-400 font-semibold capitalize">{d.room?.replace(/_/g, ' ')}</span>
                                </div>
                                <p className="text-sm text-foreground font-medium">{d.issue}</p>
                                {d.action && (
                                  <div className="mt-1.5 flex items-start gap-1.5">
                                    <Lightbulb className="w-3 h-3 text-yellow-400 shrink-0 mt-0.5" />
                                    <p className="text-xs text-yellow-400">{d.action}</p>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Upsides */}
                      {roomInsights.upsides?.length > 0 && (
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <ThumbsUp className="w-4 h-4 text-emerald-400" />
                            <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Marketing Upsides — Highlight These</p>
                          </div>
                          <div className="space-y-2">
                            {roomInsights.upsides.map((u, i) => (
                              <div key={i} className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold capitalize">{u.room?.replace(/_/g, ' ')}</span>
                                </div>
                                <p className="text-sm text-foreground font-medium">{u.highlight}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <button onClick={() => { setRoomInsights(null); generateInsights(); }}
                        className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1">
                        <Lightbulb className="w-3 h-3" /> Regenerate insights
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Share Links Tab */}
          {activeTab === "shares" && (
            <div className="space-y-4">
              {/* Summary row */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Links Created", value: trackableLinks.length, color: "text-primary", bg: "bg-primary/10" },
                  { label: "Total Clicks", value: totalLinkClicks, color: "text-blue-400", bg: "bg-blue-500/10" },
                  { label: "Conversions", value: totalLinkConversions, color: "text-emerald-400", bg: "bg-emerald-500/10" },
                ].map(({ label, value, color, bg }) => (
                  <div key={label} className={`rounded-xl p-3 text-center ${bg}`}>
                    <p className={`text-2xl font-bold ${color}`}>{value}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
                  </div>
                ))}
              </div>

              {trackableLinks.length === 0 ? (
                <div className="text-center py-10">
                  <Link2 className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No share links created yet.</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Use the Share button to generate trackable links.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">All Trackable Links</p>
                  {trackableLinks.map(link => {
                    const url = buyerViewUrl(link.showcase_token, { slug: link.slug });
                    const conversions = buyers.filter(b => b.traffic_source === link.slug).length;
                    const convRate = link.click_count > 0 ? Math.round((conversions / link.click_count) * 100) : 0;
                    const onboardedBuyers = buyers.filter(b => b.traffic_source === link.slug);
                    return (
                      <div key={link.id} className="bg-secondary/40 border border-border/40 rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <Link2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">{link.label}</p>
                              <p className="text-[10px] text-muted-foreground font-mono truncate">{url}</p>
                            </div>
                          </div>
                          <button onClick={() => copyTrackableUrl(link)} className="p-1.5 rounded-lg hover:bg-secondary transition-colors shrink-0">
                            {copiedLink === link.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
                          </button>
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                          <div className="flex items-center gap-1 text-blue-400">
                            <MousePointerClick className="w-3 h-3" />
                            <span className="font-semibold">{link.click_count || 0}</span>
                            <span className="text-muted-foreground">clicks</span>
                          </div>
                          <div className="flex items-center gap-1 text-emerald-400">
                            <Users className="w-3 h-3" />
                            <span className="font-semibold">{conversions}</span>
                            <span className="text-muted-foreground">converted</span>
                          </div>
                          <div className="flex items-center gap-1 text-yellow-400">
                            <TrendingUp className="w-3 h-3" />
                            <span className="font-semibold">{convRate}%</span>
                            <span className="text-muted-foreground">conv. rate</span>
                          </div>
                          {link.platform && (
                            <span className="ml-auto px-2 py-0.5 rounded-full bg-secondary text-[10px] text-muted-foreground capitalize">{link.platform}</span>
                          )}
                        </div>

                        {/* Onboarded buyers from this link */}
                        {onboardedBuyers.length > 0 && (
                          <div className="pt-1 border-t border-border/30">
                            <p className="text-[10px] text-muted-foreground mb-1.5">Onboarded via this link:</p>
                            <div className="flex flex-wrap gap-1.5">
                              {onboardedBuyers.map(b => (
                                <button key={b.id} onClick={() => { onClose(); onSelectBuyer(b); }}
                                  className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-primary/10 border border-primary/20 hover:bg-primary/20 transition-colors">
                                  <div className="w-4 h-4 rounded-full bg-primary/30 flex items-center justify-center text-[9px] font-bold text-primary">
                                    {(b.lead_name || '?')[0].toUpperCase()}
                                  </div>
                                  <span className="text-[10px] text-foreground">{b.lead_name || 'Unknown'}</span>
                                  <IntentBadge score={b.buyer_intent_score} compact />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {link.last_clicked_at && (
                          <p className="text-[10px] text-muted-foreground">Last clicked: {new Date(link.last_clicked_at).toLocaleString()}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Photos Tab */}
          {activeTab === "photos" && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-muted-foreground">{photos.length} photo{photos.length !== 1 ? "s" : ""} for this listing</p>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90 cursor-pointer transition-colors">
                  {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                  {uploadingPhoto ? "Uploading…" : "Upload photo"}
                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={uploadingPhoto} />
                </label>
              </div>
              {photos.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-border/50 rounded-xl">
                  <ImagePlus className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No photos yet</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">Upload photos to showcase this listing.</p>
                </div>
              ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photos.map(idea => (
                  <div key={idea.id} onClick={() => setLightboxImg(idea.image_url)}
                    className="relative rounded-xl overflow-hidden aspect-video bg-secondary cursor-pointer group border border-border/40 hover:border-primary/40 transition-all">
                    <img src={idea.image_url} alt={idea.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={e => e.target.closest('div').style.display = 'none'} />
                    {idea.room && (
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5">
                        <p className="text-[10px] text-white font-medium truncate">{idea.room}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              )}
            </div>
          )}

          {/* 3D Model Tab */}
          {activeTab === "3d" && (
            <div>
              <p className="text-xs text-muted-foreground mb-3">Interactive 3D model — drag to rotate, scroll to zoom</p>
              <div className="rounded-xl overflow-hidden border border-border/50" style={{ height: 380 }}>
                <SmartModelViewer modelUrl={showcase.model_url} modelType={showcase.model_type || null} className="w-full h-full" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

      {lightboxImg && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm"
          onClick={() => setLightboxImg(null)}>
          <button className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
            <X className="w-5 h-5 text-white" />
          </button>
          <img src={lightboxImg} alt="Property photo"
            className="max-w-[90vw] max-h-[85vh] object-contain rounded-xl"
            onClick={e => e.stopPropagation()} />
        </div>
      )}
  </>
  );
}