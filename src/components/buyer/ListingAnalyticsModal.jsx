import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Eye, Users, Clock, Star, ExternalLink, Share2, Link2, Copy, Check, MessageSquare, ThumbsUp, ThumbsDown, Lightbulb, Loader2, ImagePlus, Flame, Box } from "lucide-react";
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

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2]";
const BTN_PRIMARY = `inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A2E] text-[14px] font-bold text-[#FAF7F2] transition-colors hover:bg-[#2A2A45] ${FOCUS}`;
const CHIP = "inline-flex items-center gap-1.5 rounded-full bg-[#EFE8DD] px-2.5 py-0.5 text-[12px] font-semibold leading-5 text-[#1A1A2E]";
const CHIP_INK = "inline-flex items-center gap-1 rounded-full bg-[#1A1A2E] px-2 py-0.5 text-[12px] font-bold leading-5 text-[#FAF7F2]";

function EmptyState({ icon: Icon, title, body, action, dashed = false }) {
  return (
    <div className={`la-rise flex flex-col items-center rounded-3xl bg-white px-6 py-12 text-center ${dashed ? "border border-dashed border-[#C9BFB2]" : "border border-[#E4DCD2]"}`}>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFE8DD]"><Icon className="h-5 w-5" aria-hidden /></span>
      <h3 className="mt-4 text-[16px] font-bold leading-6">{title}</h3>
      <p className="mt-1 max-w-sm text-[14px] leading-6 text-[#5F574E]">{body}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export default function ListingAnalyticsModal({ showcase, buyers, onClose, onSelectBuyer, onShare }) {
  const [activeTab, setActiveTab] = useState("analytics")
  const [scrolled, setScrolled] = useState(false);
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

  useEffect(() => {
    document.getElementById(`la-tab-${activeTab}`)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [activeTab]);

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
  const directSharePct = totalShares > 0 ? Math.round((realtorShares / totalShares) * 100) : 0;
  const registerPct = totalViews > 0 ? Math.round((uniqueBuyers / totalViews) * 100) : 0;
  const socialSharePct = totalShares > 0 ? Math.round((buyerShares / totalShares) * 100) : 0;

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
    { id: "buyers", label: "Buyers", count: uniqueBuyers },
    { id: "room-insights", label: "Room Insights", count: hasRoomData ? sortedRooms.length : null, loading: tabCountsLoading },
    { id: "shares", label: "Share Links", count: trackableLinks.length, loading: tabCountsLoading },
    { id: "photos", label: "Photos", count: photos.length, loading: tabCountsLoading },
    ...(has3D ? [{ id: "3d", label: "3D Model" }] : []),
  ];

  const isEmpty = totalViews === 0 && uniqueBuyers === 0;
  const handleShare = () => {
    if (onShare) onShare(showcase);
    else setActiveTab("shares");
  };
  const onTabKeyDown = (e) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const idx = tabs.findIndex((t) => t.id === activeTab);
    let next = idx;
    if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
    if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = tabs.length - 1;
    setActiveTab(tabs[next].id);
    requestAnimationFrame(() => document.getElementById(`la-tab-${tabs[next].id}`)?.focus());
  };

  const kpis = [
    { icon: Eye, label: "Total views", value: totalViews, hint: "All visits to the link" },
    { icon: Users, label: "Unique buyers", value: uniqueBuyers, hint: "Buyers who registered" },
    { icon: Flame, label: "Hot leads", value: hotCount, hint: "Intent score 70 or more" },
    { icon: Star, label: "Avg intent", value: `${avgScore}%`, hint: uniqueBuyers > 0 ? `Average of ${uniqueBuyers} buyer${uniqueBuyers !== 1 ? "s" : ""}` : "Needs at least one buyer" },
  ];
  const secondary = [
    { label: "Avg session", value: fmt(avgSession) },
    { label: "Family invited", value: totalFamilyInvited },
    { label: "Link clicks", value: totalLinkClicks },
  ];
  const registeredPctClamped = Math.min(100, registerPct);
  const anonymousViews = Math.max(0, totalViews - uniqueBuyers);

  const uploadControl = (compact) => (
    <label className={`${BTN_PRIMARY} ${compact ? "h-10 px-4" : "h-12 px-6"} cursor-pointer focus-within:ring-2 focus-within:ring-[#1A1A2E] focus-within:ring-offset-2`}>
      {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      {uploadingPhoto ? "Uploading…" : "Upload photo"}
      <input type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} disabled={uploadingPhoto} />
    </label>
  );

  const modal = (
    <>
      <style>{`
        @keyframes la-sheet-up { from { opacity: 0; transform: translateY(32px); } to { opacity: 1; transform: none; } }
        @keyframes la-sheet-pop { from { opacity: 0; transform: translateY(12px) scale(0.98); } to { opacity: 1; transform: none; } }
        @keyframes la-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes la-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        @keyframes la-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .la-overlay { animation: la-fade 200ms ease-out both; }
        .la-panel { animation: la-sheet-up 300ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
        @media (min-width: 640px) { .la-panel { animation-name: la-sheet-pop; } }
        .la-rise { animation: la-rise 320ms ease-out both; animation-delay: calc(var(--i, 0) * 50ms); }
        .la-grow { transform-origin: left center; animation: la-grow 700ms cubic-bezier(0.2, 0.8, 0.2, 1) both; animation-delay: calc(var(--i, 0) * 50ms + 150ms); }
        .la-tabs::-webkit-scrollbar { display: none; }
        @media (prefers-reduced-motion: reduce) {
          .la-overlay, .la-panel, .la-rise, .la-grow { animation: none !important; }
          .la-card { transition: none !important; }
        }
      `}</style>
      <div
        className="la-overlay fixed inset-0 z-[100] flex items-end justify-center bg-[#1A1A2E]/55 backdrop-blur-sm sm:items-center sm:p-6"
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
          className="la-panel home-editorial flex h-[100dvh] w-full flex-col overflow-hidden bg-[#FAF7F2] font-['Manrope',ui-sans-serif,system-ui,sans-serif] text-[#1A1A2E] shadow-2xl outline-none sm:h-[min(760px,90dvh)] sm:max-w-[880px] sm:rounded-3xl sm:border sm:border-[#E4DCD2]"
        >
          {/* Header (stays put while the body scrolls) */}
          <header className={`shrink-0 bg-[#FAF7F2] px-4 pt-[max(1rem,env(safe-area-inset-top))] transition-shadow sm:px-8 sm:pt-6 ${scrolled ? "shadow-[0_8px_16px_-12px_rgba(26,26,46,0.35)]" : ""}`}>
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#E4DCD2] bg-[#EFE8DD] sm:h-16 sm:w-16">
                {coverUrl ? (
                  <img src={coverUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-1.5 text-center">
                    <ImagePlus className="h-4 w-4 text-[#5F574E]" aria-hidden />
                    <HapstrLogo height={14} variant="ink" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h2 id="listing-analytics-title" className="truncate text-[20px] font-extrabold leading-7 tracking-tight">{headline}</h2>
                {showAddress ? <p className="truncate text-[14px] leading-6 text-[#5F574E]">{address}</p> : null}
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] leading-6">
                  {price ? (
                    <span className="text-[16px] font-bold tabular-nums">{price}</span>
                  ) : (
                    <span className="text-[#5F574E]">Price not set</span>
                  )}
                  {detailBits.length > 0 ? <span className="text-[#5F574E]">{detailBits.join(" · ")}</span> : null}
                  {mlsLink ? (
                    <a
                      href={mlsLink}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1 rounded font-semibold underline decoration-[#1A1A2E]/30 underline-offset-4 transition-colors hover:decoration-[#1A1A2E] ${FOCUS}`}
                    >
                      MLS listing <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  ) : null}
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={handleClose}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E4DCD2] bg-white text-[#1A1A2E] transition-colors hover:bg-[#EFE8DD] ${FOCUS}`}
                aria-label="Close"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {description ? (
              <p className="mt-3 line-clamp-1 text-[14px] leading-6 text-[#5F574E] sm:line-clamp-2 [@media(max-height:700px)]:hidden">{description}</p>
            ) : null}

            {/* Tabs */}
            <div className="relative -mx-4 mt-4 border-b border-[#E4DCD2] sm:-mx-8">
              <div
                role="tablist"
                aria-label="Listing analytics sections"
                onKeyDown={onTabKeyDown}
                className="la-tabs flex gap-6 overflow-x-auto px-4 pr-10 [scrollbar-width:none] sm:px-8 sm:pr-8"
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`la-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="la-tabpanel"
                      tabIndex={active ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap text-[14px] font-semibold transition-colors ${FOCUS} ${
                        active ? "text-[#1A1A2E]" : "text-[#5F574E] hover:text-[#1A1A2E]"
                      }`}
                    >
                      {tab.label}
                      {tab.loading ? (
                        <span className="inline-block h-6 w-6 animate-pulse rounded-full bg-[#E4DCD2]" aria-hidden />
                      ) : tab.count != null ? (
                        <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-[12px] font-bold tabular-nums ${active ? "bg-[#1A1A2E] text-[#FAF7F2]" : "bg-[#EFE8DD] text-[#1A1A2E]"}`}>
                          {tab.count}
                        </span>
                      ) : null}
                      <span className={`absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#1A1A2E] transition-opacity ${active ? "opacity-100" : "opacity-0"}`} aria-hidden />
                    </button>
                  );
                })}
              </div>
              <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#FAF7F2] to-transparent sm:hidden" aria-hidden />
            </div>
          </header>

          <div
            id="la-tabpanel"
            role="tabpanel"
            aria-labelledby={`la-tab-${activeTab}`}
            onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-8"
          >
            <div key={activeTab} className="space-y-4 sm:space-y-6">

              {/* Analytics Tab */}
              {activeTab === "analytics" && (
                <>
                  {isEmpty && (
                    <section className="la-rise flex flex-col gap-4 rounded-3xl border border-[#E4DCD2] bg-white p-6 sm:flex-row sm:items-center sm:gap-6 sm:p-8" style={{ "--i": 0 }}>
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1A1A2E] text-[#FAF7F2]">
                        <Share2 className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[20px] font-extrabold leading-7">No buyer views yet</h3>
                        <p className="mt-1 text-[14px] leading-6 text-[#5F574E]">
                          Share the listing link to start collecting views and leads.
                          {realtorShares > 0 ? ` You have shared it ${realtorShares} time${realtorShares !== 1 ? "s" : ""} so far, so give buyers a little time.` : ""}
                        </p>
                      </div>
                      <button type="button" onClick={handleShare} className={`${BTN_PRIMARY} h-12 px-6`}>
                        <Share2 className="h-4 w-4" aria-hidden /> Share this listing
                      </button>
                    </section>
                  )}

                  {/* Hero KPIs */}
                  <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    {kpis.map(({ icon: Icon, label, value, hint }, i) => {
                      const zero = value === 0 || value === "0%";
                      return (
                        <div key={label} className="la-rise la-card rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6" style={{ "--i": i + (isEmpty ? 1 : 0) }}>
                          <div className="flex items-center gap-2 text-[14px] font-semibold text-[#5F574E]">
                            <Icon className="h-4 w-4 shrink-0 text-[#1A1A2E]" aria-hidden />
                            <span className="truncate">{label}</span>
                          </div>
                          <p className={`mt-3 text-[28px] font-extrabold leading-9 tabular-nums tracking-tight sm:text-[40px] sm:leading-[48px] ${zero ? "text-[#7A7066]" : "text-[#1A1A2E]"}`}>{value}</p>
                          <p className="mt-1 text-[12px] leading-4 text-[#5F574E]">{hint}</p>
                        </div>
                      );
                    })}
                  </section>

                  {/* Secondary stats, one quiet strip */}
                  <section aria-label="More activity" className="la-rise grid grid-cols-3 divide-x divide-[#E4DCD2] rounded-2xl border border-[#E4DCD2] bg-white" style={{ "--i": 5 }}>
                    {secondary.map(({ label, value }) => (
                      <div key={label} className="px-4 py-4 sm:px-6">
                        <p className="text-[12px] font-semibold leading-4 text-[#5F574E]">{label}</p>
                        <p className="mt-1 text-[20px] font-bold leading-7 tabular-nums">{value}</p>
                      </div>
                    ))}
                  </section>

                  {/* Honest breakdown: two separate, true visuals */}
                  {(!isEmpty || totalShares > 0) && (
                    <section aria-label="Traffic and share breakdown" className={`grid gap-4 ${!isEmpty && totalShares > 0 ? "lg:grid-cols-2" : ""}`}>
                      {!isEmpty && (
                        <div className="la-rise rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6" style={{ "--i": 6 }}>
                          <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5F574E]">Views to buyers</h3>
                          <p className="mt-3 flex items-baseline gap-2">
                            <span className="text-[28px] font-extrabold leading-9 tabular-nums">{registerPct}%</span>
                            <span className="text-[14px] text-[#5F574E]">of views registered</span>
                          </p>
                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E4DCD2]" role="img" aria-label={`${uniqueBuyers} of ${totalViews} views registered`}>
                            <div className="la-grow h-full rounded-full bg-[#1A1A2E]" style={{ width: `${registeredPctClamped}%`, "--i": 6 }} />
                          </div>
                          <p className="mt-3 text-[14px] leading-6 text-[#5F574E]">
                            <span className="font-semibold text-[#1A1A2E]">{uniqueBuyers}</span> registered · <span className="font-semibold text-[#1A1A2E]">{anonymousViews}</span> anonymous
                          </p>
                        </div>
                      )}
                      {totalShares > 0 && (
                        <div className="la-rise rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6" style={{ "--i": 7 }}>
                          <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5F574E]">Who shared it</h3>
                          <p className="mt-3 flex items-baseline gap-2">
                            <span className="text-[28px] font-extrabold leading-9 tabular-nums">{totalShares}</span>
                            <span className="text-[14px] text-[#5F574E]">total share{totalShares !== 1 ? "s" : ""}</span>
                          </p>
                          <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[#E4DCD2]" role="img" aria-label={`${realtorShares} shared by you, ${buyerShares} shared by buyers`}>
                            {directSharePct > 0 ? <div className="la-grow h-full bg-[#1A1A2E]" style={{ width: `${directSharePct}%`, "--i": 7 }} /> : null}
                            {socialSharePct > 0 ? <div className="la-grow h-full bg-[#B4532A]" style={{ width: `${socialSharePct}%`, "--i": 8 }} /> : null}
                          </div>
                          <ul className="mt-3 space-y-1 text-[14px] leading-6">
                            <li className="flex items-center gap-2">
                              <span className="h-2.5 w-2.5 rounded-full bg-[#1A1A2E]" aria-hidden />
                              <span className="flex-1 text-[#5F574E]">Shared by you</span>
                              <span className="font-semibold tabular-nums">{realtorShares} · {directSharePct}%</span>
                            </li>
                            <li className="flex items-center gap-2">
                              <span className="h-2.5 w-2.5 rounded-full bg-[#B4532A]" aria-hidden />
                              <span className="flex-1 text-[#5F574E]">Shared by buyers</span>
                              <span className="font-semibold tabular-nums">{buyerShares} · {socialSharePct}%</span>
                            </li>
                          </ul>
                        </div>
                      )}
                    </section>
                  )}

                  {/* Top Sources */}
                  {topSources.length > 0 && (
                    <section className="la-rise rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6" style={{ "--i": 8 }}>
                      <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5F574E]">Top traffic sources</h3>
                      <ul className="mt-4 space-y-3">
                        {topSources.map(([src, count], i) => (
                          <li key={src} className="flex items-center gap-4">
                            <span className="w-24 shrink-0 truncate text-[14px] font-semibold sm:w-32">{src}</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E4DCD2]">
                              <div className="la-grow h-full rounded-full bg-[#1A1A2E]" style={{ width: `${Math.round((count / uniqueBuyers) * 100)}%`, "--i": 8 + i }} />
                            </div>
                            <span className="w-8 shrink-0 text-right text-[14px] font-semibold tabular-nums">{count}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              )}

              {/* Buyers Tab */}
              {activeTab === "buyers" && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="mr-2 text-[14px] text-[#5F574E]">{uniqueBuyers} buyer{uniqueBuyers !== 1 ? "s" : ""} viewed this listing</p>
                    {hotCount > 0 && (
                      <span className={CHIP}><Flame className="h-3.5 w-3.5" aria-hidden /> {hotCount} Hot</span>
                    )}
                    {totalFamilyInvited > 0 && (
                      <span className={CHIP}><Users className="h-3.5 w-3.5" aria-hidden /> {totalFamilyInvited} Family invited</span>
                    )}
                  </div>

                  {buyers.length === 0 && (
                    <EmptyState
                      icon={Users}
                      title="No buyers yet"
                      body="Share this listing to start getting buyer activity."
                      action={<button type="button" onClick={handleShare} className={`${BTN_PRIMARY} h-12 px-6`}><Share2 className="h-4 w-4" aria-hidden /> Share this listing</button>}
                    />
                  )}

                  <ul className="space-y-3">
                    {[...buyers]
                      .sort((a, b) => (b.buyer_intent_score || 0) - (a.buyer_intent_score || 0))
                      .map((buyer, i) => {
                        const hasWorkspace = (buyer.collaborators_count || 0) > 0;
                        const workspaceInviteCount = buyer.collaborators_count || 0;
                        return (
                          <li key={buyer.id} className="la-rise" style={{ "--i": Math.min(i, 8) }}>
                            <button
                              type="button"
                              onClick={() => { onClose(); onSelectBuyer(buyer); }}
                              className={`la-card group/buyer flex w-full items-start gap-4 rounded-2xl border border-[#E4DCD2] bg-white p-4 text-left transition-colors hover:border-[#1A1A2E]/40 hover:bg-[#FAF7F2] sm:p-5 ${FOCUS}`}
                            >
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1A1A2E] text-[16px] font-bold text-[#FAF7F2]" aria-hidden>
                                {(buyer.lead_name || "?")[0].toUpperCase()}
                              </div>
                              <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-[16px] font-bold leading-6">{buyer.lead_name || "Unknown"}</p>
                                  <IntentBadge score={buyer.buyer_intent_score} />
                                  <StatusBadge status={buyer.status} />
                                  {hasWorkspace && (
                                    <span className={CHIP}><Users className="h-3.5 w-3.5" aria-hidden /> Family workspace · {workspaceInviteCount} member{workspaceInviteCount !== 1 ? "s" : ""}</span>
                                  )}
                                  {(buyer.ai_chat_messages || 0) > 0 && (
                                    <span className={CHIP}><MessageSquare className="h-3.5 w-3.5" aria-hidden /> {buyer.ai_chat_messages} AI chats</span>
                                  )}
                                </div>
                                <p className="truncate text-[14px] leading-6 text-[#5F574E]">{buyer.email || buyer.phone || "—"}</p>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] leading-6 text-[#5F574E]">
                                  <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" aria-hidden /> {fmt(buyer.session_duration)} session</span>
                                  {buyer.session_duration > 0 && buyer.model_time_spent > 0 && (
                                    <span className="flex items-center gap-1.5"><Box className="h-3.5 w-3.5" aria-hidden /> {fmt(buyer.model_time_spent)} in 3D</span>
                                  )}
                                  <span className="font-semibold text-[#1A1A2E]">via {buyer.first_touch_source || buyer.source || "Direct"}</span>
                                  {buyer.last_activity && <span>Last seen {new Date(buyer.last_activity).toLocaleDateString()}</span>}
                                  {(buyer.listing_shares || 0) > 0 && <span>Shared {buyer.listing_shares}×</span>}
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="text-[20px] font-extrabold leading-7 tabular-nums sm:text-[28px] sm:leading-9">{buyer.buyer_intent_score || 0}</p>
                                <p className="text-[12px] leading-4 text-[#5F574E]">intent</p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                </>
              )}

              {/* Room Insights Tab */}
              {activeTab === "room-insights" && (
                <>
                  {!hasRoomData ? (
                    <EmptyState icon={MessageSquare} title="No spatial pins yet" body="Buyers who drop pins on rooms or the map will generate data here." />
                  ) : (
                    <>
                      <section>
                        <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5F574E]">Most discussed rooms</h3>
                        <ul className="mt-4 space-y-3">
                          {sortedRooms.map(([room, data], i) => {
                            const maxCount = sortedRooms[0][1].count;
                            const pct = Math.round((data.count / maxCount) * 100);
                            const isHot = data.count >= 2;
                            return (
                              <li key={room} className={`la-rise rounded-2xl border bg-white p-4 sm:p-6 ${isHot ? "border-[#1A1A2E]/40" : "border-[#E4DCD2]"}`} style={{ "--i": Math.min(i, 8) }}>
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[16px] font-bold capitalize">{room.replace(/_/g, " ")}</span>
                                    {isHot && <span className={CHIP_INK}><Flame className="h-3.5 w-3.5" aria-hidden /> Hot</span>}
                                  </div>
                                  <span className="text-[14px] font-semibold tabular-nums text-[#5F574E]">{data.count} pin{data.count !== 1 ? "s" : ""}</span>
                                </div>
                                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E4DCD2]">
                                  <div className={`la-grow h-full rounded-full ${isHot ? "bg-[#1A1A2E]" : "bg-[#8F857A]"}`} style={{ width: `${pct}%`, "--i": Math.min(i, 8) }} />
                                </div>
                                <div className="mt-3 space-y-1">
                                  {data.comments.slice(0, 3).map((comment, ci) => (
                                    <p key={ci} className="text-[14px] leading-6 text-[#5F574E]">“{comment}”</p>
                                  ))}
                                  {data.comments.length > 3 && (
                                    <p className="text-[12px] leading-4 text-[#5F574E]">+{data.comments.length - 3} more comments</p>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </section>

                      {!roomInsights && (
                        <button
                          type="button"
                          onClick={generateInsights}
                          disabled={loadingInsights}
                          className={`${BTN_PRIMARY} h-12 w-full px-6 disabled:opacity-60`}
                        >
                          {loadingInsights
                            ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Analyzing buyer feedback…</>
                            : <><Lightbulb className="h-4 w-4" aria-hidden /> Generate AI realtor insights</>}
                        </button>
                      )}

                      {roomInsights && (
                        <div className="space-y-4">
                          {roomInsights.summary && (
                            <div className="rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6">
                              <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5F574E]">Summary</h3>
                              <p className="mt-2 text-[14px] leading-6">{roomInsights.summary}</p>
                            </div>
                          )}
                          {roomInsights.downsides?.length > 0 && (
                            <div>
                              <div className="mb-3 flex items-center gap-2 text-[#8A2E14]">
                                <ThumbsDown className="h-4 w-4" aria-hidden />
                                <h3 className="text-[12px] font-bold uppercase tracking-[0.08em]">Buyer concerns · address these</h3>
                              </div>
                              <div className="space-y-3">
                                {roomInsights.downsides.map((d, i) => (
                                  <div key={i} className="rounded-2xl border border-[#F0D2C5] bg-[#FBEFE9] p-4">
                                    <span className="inline-flex rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold capitalize text-[#8A2E14]">{d.room?.replace(/_/g, " ")}</span>
                                    <p className="mt-2 text-[14px] font-semibold leading-6">{d.issue}</p>
                                    {d.action && (
                                      <div className="mt-2 flex items-start gap-2 text-[#6B4A00]">
                                        <Lightbulb className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden />
                                        <p className="text-[14px] leading-6">{d.action}</p>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          {roomInsights.upsides?.length > 0 && (
                            <div>
                              <div className="mb-3 flex items-center gap-2 text-[#1F6B4A]">
                                <ThumbsUp className="h-4 w-4" aria-hidden />
                                <h3 className="text-[12px] font-bold uppercase tracking-[0.08em]">Marketing upsides · highlight these</h3>
                              </div>
                              <div className="space-y-3">
                                {roomInsights.upsides.map((u, i) => (
                                  <div key={i} className="rounded-2xl border border-[#CFE6D8] bg-[#EAF4EE] p-4">
                                    <span className="inline-flex rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold capitalize text-[#1F6B4A]">{u.room?.replace(/_/g, " ")}</span>
                                    <p className="mt-2 text-[14px] font-semibold leading-6">{u.highlight}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => { setRoomInsights(null); generateInsights(); }}
                            className={`inline-flex h-10 items-center gap-2 rounded-full px-2 text-[14px] font-semibold text-[#5F574E] transition-colors hover:text-[#1A1A2E] ${FOCUS}`}
                          >
                            <Lightbulb className="h-4 w-4" aria-hidden /> Regenerate insights
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {/* Share Links Tab */}
              {activeTab === "shares" && (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { label: "Links created", value: trackableLinks.length },
                      { label: "Total clicks", value: totalLinkClicks },
                      { label: "Conversions", value: totalLinkConversions },
                    ].map(({ label, value }, i) => (
                      <div key={label} className="la-rise rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6" style={{ "--i": i }}>
                        <p className={`text-[28px] font-extrabold leading-9 tabular-nums sm:text-[40px] sm:leading-[48px] ${value === 0 ? "text-[#7A7066]" : ""}`}>{value}</p>
                        <p className="mt-1 text-[12px] font-semibold leading-4 text-[#5F574E] sm:text-[14px] sm:leading-6">{label}</p>
                      </div>
                    ))}
                  </div>

                  {trackableLinks.length === 0 ? (
                    <EmptyState
                      icon={Link2}
                      title="No share links yet"
                      body="Create a trackable link to see which channel brings buyers."
                      action={<button type="button" onClick={handleShare} className={`${BTN_PRIMARY} h-12 px-6`}><Share2 className="h-4 w-4" aria-hidden /> Open share options</button>}
                    />
                  ) : (
                    <section>
                      <h3 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#5F574E]">All trackable links</h3>
                      <ul className="mt-4 space-y-3">
                        {trackableLinks.map((link, i) => {
                          const url = buyerViewUrl(link.showcase_token, { slug: link.slug });
                          const onboardedBuyers = buyers.filter((b) => b.traffic_source === link.slug);
                          const conversions = onboardedBuyers.length;
                          const convRate = link.click_count > 0 ? Math.round((conversions / link.click_count) * 100) : 0;
                          return (
                            <li key={link.id} className="la-rise rounded-2xl border border-[#E4DCD2] bg-white p-4 sm:p-6" style={{ "--i": Math.min(i + 3, 8) }}>
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE8DD]"><Link2 className="h-4 w-4" aria-hidden /></span>
                                  <div className="min-w-0">
                                    <p className="truncate text-[16px] font-bold leading-6">{link.label}</p>
                                    <p className="truncate font-mono text-[12px] leading-4 text-[#5F574E]">{url}</p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => copyTrackableUrl(link)}
                                  aria-label={copiedLink === link.id ? "Link copied" : `Copy link ${link.label}`}
                                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E4DCD2] transition-colors hover:bg-[#EFE8DD] ${FOCUS}`}
                                >
                                  {copiedLink === link.id ? <Check className="h-4 w-4 text-[#1F6B4A]" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                                </button>
                              </div>
                              <dl className="mt-4 grid grid-cols-3 gap-4 border-t border-[#E4DCD2] pt-4">
                                <div><dt className="text-[12px] font-semibold leading-4 text-[#5F574E]">Clicks</dt><dd className="mt-1 text-[20px] font-bold leading-7 tabular-nums">{link.click_count || 0}</dd></div>
                                <div><dt className="text-[12px] font-semibold leading-4 text-[#5F574E]">Converted</dt><dd className="mt-1 text-[20px] font-bold leading-7 tabular-nums">{conversions}</dd></div>
                                <div><dt className="text-[12px] font-semibold leading-4 text-[#5F574E]">Conv. rate</dt><dd className="mt-1 text-[20px] font-bold leading-7 tabular-nums">{convRate}%</dd></div>
                              </dl>
                              {(link.platform || link.last_clicked_at) && (
                                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-4 text-[#5F574E]">
                                  {link.platform && <span className="rounded-full bg-[#EFE8DD] px-2 py-0.5 font-semibold capitalize text-[#1A1A2E]">{link.platform}</span>}
                                  {link.last_clicked_at && <span>Last clicked {new Date(link.last_clicked_at).toLocaleString()}</span>}
                                </p>
                              )}
                              {onboardedBuyers.length > 0 && (
                                <div className="mt-4 border-t border-[#E4DCD2] pt-4">
                                  <p className="mb-2 text-[12px] font-semibold leading-4 text-[#5F574E]">Onboarded via this link</p>
                                  <div className="flex flex-wrap gap-2">
                                    {onboardedBuyers.map((b) => (
                                      <button
                                        key={b.id}
                                        type="button"
                                        onClick={() => { onClose(); onSelectBuyer(b); }}
                                        className={`flex min-h-10 items-center gap-2 rounded-full border border-[#E4DCD2] bg-[#FAF7F2] py-1 pl-1 pr-2 transition-colors hover:border-[#1A1A2E]/40 ${FOCUS}`}
                                      >
                                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1A1A2E] text-[12px] font-bold text-[#FAF7F2]" aria-hidden>{(b.lead_name || "?")[0].toUpperCase()}</span>
                                        <span className="text-[14px] font-semibold">{b.lead_name || "Unknown"}</span>
                                        <IntentBadge score={b.buyer_intent_score} />
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}
                </>
              )}

              {/* Photos Tab */}
              {activeTab === "photos" && (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-[14px] text-[#5F574E]">{photos.length} photo{photos.length !== 1 ? "s" : ""} for this listing</p>
                    {uploadControl(true)}
                  </div>
                  {photos.length === 0 ? (
                    <EmptyState icon={ImagePlus} title="No photos yet" body="Upload photos to showcase this listing." action={uploadControl(false)} dashed />
                  ) : (
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                      {photos.map((idea, i) => (
                        <button
                          type="button"
                          key={idea.id}
                          onClick={() => setLightboxImg(idea.image_url)}
                          aria-label={`View photo${idea.room ? `: ${idea.room}` : ""}`}
                          className={`la-rise la-card group relative aspect-video overflow-hidden rounded-2xl border border-[#E4DCD2] bg-[#EFE8DD] transition-colors hover:border-[#1A1A2E]/40 ${FOCUS}`}
                          style={{ "--i": Math.min(i, 8) }}
                        >
                          <img
                            src={idea.image_url}
                            alt={idea.title || ""}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                            onError={(e) => { e.target.closest("button").style.display = "none"; }}
                          />
                          {idea.room && (
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A1A2E]/80 to-transparent px-3 pb-2 pt-6 text-left">
                              <p className="truncate text-[12px] font-semibold text-white">{idea.room}</p>
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* 3D Model Tab */}
              {activeTab === "3d" && (
                <>
                  <p className="text-[14px] text-[#5F574E]">Interactive 3D model. Drag to rotate, scroll to zoom.</p>
                  <div className="overflow-hidden rounded-2xl border border-[#E4DCD2]" style={{ height: 380 }}>
                    <SmartModelViewer modelUrl={showcase.model_url} modelType={showcase.model_type || null} className="h-full w-full" />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {lightboxImg && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#1A1A2E]/90 backdrop-blur-sm"
          onClick={() => setLightboxImg(null)}
        >
          <button
            type="button"
            aria-label="Close photo"
            className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="h-5 w-5 text-white" aria-hidden />
          </button>
          <img
            src={lightboxImg}
            alt="Property photo"
            className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );

  return typeof document !== "undefined" ? createPortal(modal, document.body) : modal;
}
