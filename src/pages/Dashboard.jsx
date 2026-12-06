import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowRight, Home as HomeIcon, UserPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useWorkspaceShowcases, useWorkspaceBuyerLeads, useWorkspaceMessages } from "@/hooks/useWorkspaceData";
import { useRealtorUnreadCount } from "@/hooks/useUnreadMessageCount";
import { useAuth } from "@/lib/AuthContext";
import { useDelayedLoading } from "@/components/ds";
import RealtorHomeView, { REALTOR_RANGES } from "@/components/dashboard/RealtorHomeView";
import ShareModal from "@/components/showcase/ShareModal";
import { buildFollowUpQueue, isCountableBuyer, summarizeRealtorHome } from "@/lib/realtorHomeSummary";
import { followUpRows, todaysOpenHouse } from "@/lib/realtorHomeToday";

const DAY = 24 * 60 * 60 * 1000;

/** "harshil nayee" -> "Harshil" */
export function titleCaseFirstName(fullName) {
  const first = String(fullName || "").trim().split(/\s+/)[0] || "";
  if (!first || first.includes("@")) return "";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

function partOfDay(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

const ts = (v) => {
  const t = v ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};
const joinedAt = (lead) => ts(lead.created_date) ?? ts(lead.first_visit_at);
const activeAt = (lead) => ts(lead.last_activity) ?? ts(lead.updated_date) ?? joinedAt(lead);
const ago = (t) => (t ? formatDistanceToNowStrict(new Date(t), { addSuffix: true }) : "");
const shortPlace = (s = "") => String(s).split(",")[0].trim();

function countInWindow(items, getTs, start, end) {
  let n = 0;
  for (const it of items) {
    const t = getTs(it);
    if (t != null && t >= start && t < end) n += 1;
  }
  return n;
}

function deltaWords(cur, prev, periodWord) {
  if (!prev && !cur) return { direction: "flat", text: `No change vs last ${periodWord}` };
  if (!prev) return { direction: "new", text: `New this ${periodWord}` };
  const diff = cur - prev;
  if (diff === 0) return { direction: "flat", text: `No change vs last ${periodWord}` };
  return { direction: diff > 0 ? "up" : "down", text: `${Math.abs(diff)} vs last ${periodWord}` };
}

/** Daily buckets for current + previous window (chart + sparkline). */
function dailySeries(items, getTs, days, now) {
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const firstDay = startToday.getTime() - (days - 1) * DAY;
  const rows = [];
  for (let i = 0; i < days; i += 1) {
    const s = firstDay + i * DAY;
    rows.push({
      day: new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      current: countInWindow(items, getTs, s, s + DAY),
      previous: countInWindow(items, getTs, s - days * DAY, s - days * DAY + DAY),
    });
  }
  return rows;
}

export default function Dashboard() {
  const { user, isGuest, isAuthenticated } = useAuth();
  const [params, setParams] = useSearchParams();
  const range = REALTOR_RANGES.some((r) => r.value === params.get("range")) ? params.get("range") : "7d";
  const r = REALTOR_RANGES.find((x) => x.value === range);

  const { data: buyers = [], isLoading: buyersLoading, isError: buyersError, refetch: refetchBuyers } = useWorkspaceBuyerLeads({ expanded: false });
  const { data: showcases = [], isLoading: showcasesLoading, isError: showcasesError = false, refetch: refetchShowcases, usingMockData = false } = useWorkspaceShowcases();
  const { data: messages = [] } = useWorkspaceMessages();
  const unread = useRealtorUnreadCount();
  // Today's open house: the realtor's own OpenHouse rows (read-only), scoped to their listings below.
  const { data: openHouses = [] } = useQuery({
    queryKey: ["realtor-home-open-houses", user?.id],
    queryFn: () => base44.entities.OpenHouse.filter({ created_by_id: user.id }, "-created_date", 100),
    enabled: Boolean(isAuthenticated && user?.id && !usingMockData),
    staleTime: 30_000,
  });

  const isLoading = buyersLoading || showcasesLoading;
  const showSkeleton = useDelayedLoading(isLoading);
  const firstName = titleCaseFirstName(user?.full_name);
  const now = Date.now();
  const listingCount = usingMockData ? 0 : showcases.length;
  // A failed listing load must never read as "no listings" (would show "Add your first home").
  const loadFailed = !isLoading && !usingMockData && showcasesError;
  const needsFirstListing = !isLoading && !loadFailed && listingCount === 0;
  const retryLoad = () => { refetchShowcases?.(); refetchBuyers?.(); };

  const setRange = (value) => {
    const next = new URLSearchParams(params);
    next.set("range", value);
    setParams(next, { replace: true });
  };

  // Logic: countable buyers only (no share placeholders / traffic rows); loading/error/empty state.
  const home = useMemo(
    () => summarizeRealtorHome({ buyers, isLoading, isError: buyersError }),
    [buyers, isLoading, buyersError],
  );

  const model = useMemo(() => {
    const realBuyers = buyers.filter(isCountableBuyer);
    const periodWord = r.value === "today" ? "day" : r.value === "7d" ? "week" : "month";
    const winStart = r.value === "today" ? new Date(new Date(now).setHours(0, 0, 0, 0)).getTime() : now - r.days * DAY;
    const winLen = now - winStart;
    const curBuyers = countInWindow(realBuyers, joinedAt, winStart, now + 1);
    const prevBuyers = countInWindow(realBuyers, joinedAt, winStart - winLen, winStart);
    const series = dailySeries(realBuyers, joinedAt, r.chartDays, now);
    const sparkDays = Math.max(7, r.days);
    const spark = dailySeries(realBuyers, joinedAt, sparkDays, now).map((d) => d.current);

    const hasViewCounts = showcases.some((s) => Number.isFinite(Number(s.view_count)));
    const totalViews = showcases.reduce((sum, s) => sum + (Number(s.view_count) || 0), 0);
    // Logic: ranked hot buyers (score 70+ or status Hot), countable leads only.
    const hot = home.hotBuyers;

    const kpis = [
      {
        key: "buyers",
        label: "Interested buyers",
        period: r.period,
        value: curBuyers,
        delta: deltaWords(curBuyers, prevBuyers, periodWord),
        spark: spark.some(Boolean) ? spark : null,
        to: "/app/buyer-intelligence",
      },
      {
        key: "views",
        label: "Listing views",
        period: "all time",
        value: hasViewCounts ? totalViews : "—",
        sub: listingCount ? `Across ${listingCount} listing${listingCount === 1 ? "" : "s"}` : "No listings yet",
        to: "/app/listings",
      },
      {
        key: "unread",
        label: "Unread messages",
        period: "now",
        value: Number(unread) || 0,
        sub: unread > 0 ? "Waiting for a reply" : "You're all caught up",
        to: "/app/messages",
      },
      {
        key: "hot",
        label: "Hot buyers",
        period: "score 70+",
        value: hot.length,
        sub: hot.length ? "Ready to talk" : "None yet",
        to: "/app/buyer-intelligence",
      },
    ];

    // Needs you — speed-to-lead queue: unread messages → hot buyers with no reply → new buyers with no reply.
    const placeById = new Map(showcases.map((s) => [s.id, shortPlace(s.address || s.title)]));
    const queue = usingMockData ? [] : buildFollowUpQueue({ buyers: realBuyers, messages, now });
    const needsYou = followUpRows(queue.slice(0, 3), {
      now,
      ago,
      placeFor: (id) => placeById.get(id) || "",
      leads: realBuyers,
    });
    // Activity skips buyers already shown in Needs you (matched by listing + email).
    const shownKeys = new Set(queue.slice(0, 3).map((q) => q.key));
    const shownLeadIds = new Set(realBuyers
      .filter((b) => shownKeys.has(`${b.showcase_id || ""}::${String(b.email || "").trim().toLowerCase()}`))
      .map((b) => b.id));

    // Activity — new buyers + your listings, excluding rows already in Needs you.
    const events = [];
    realBuyers.forEach((b) => {
      if (shownLeadIds.has(b.id)) return;
      const t = joinedAt(b);
      if (!t) return;
      events.push({
        id: `b-${b.id}`,
        icon: UserPlus,
        t,
        text: `${titleCaseFirstName(b.lead_name) || "New buyer"} started following ${shortPlace(b.property_viewed) || "a listing"}`,
      });
    });
    if (!usingMockData) {
      showcases.forEach((s) => {
        const t = ts(s.created_date);
        if (!t) return;
        events.push({ id: `s-${s.id}`, icon: HomeIcon, t, text: `You added ${shortPlace(s.address || s.title) || "a listing"}` });
      });
    }
    events.sort((a, b) => b.t - a.t);
    const activity = events.slice(0, 8).map((e) => ({ ...e, when: ago(e.t).replace(" ago", "") }));

    const chartEmpty = series.every((d) => !d.current && !d.previous);
    return {
      kpis,
      needsYou,
      needsYouTotal: queue.length,
      activity,
      chart: { data: series, isEmpty: chartEmpty, label: `Last ${r.chartDays} days` },
    };
  }, [buyers, showcases, messages, home, r, now, unread, listingCount, usingMockData]);

  const dateLine = [
    new Date(now).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
    listingCount ? `${listingCount} listing${listingCount === 1 ? "" : "s"} live` : null,
  ].filter(Boolean).join(" · ");

  const setupSteps = [
    { label: "Add a listing", to: "/app/listings?upload=1", done: listingCount > 0 },
    { label: "Share it with buyers", to: "/app/listings", done: buyers.length > 0 },
    { label: "Start an open house", to: "/app/open-houses", done: false },
  ];

  let notice = null;
  if (!isLoading && isGuest && !usingMockData) {
    notice = (
      <div className="flex items-center justify-between gap-3 rounded-[12px] border border-ds-border bg-ds-surface px-4 py-3">
        <p className="min-w-0 text-[13px] leading-5 text-ds-text-2">
          <span className="font-semibold text-ds-text-1">Browsing as a guest.</span>{" "}
          <span className="hidden sm:inline">Sign in to see your buyers, messages and reports.</span>
        </p>
        <Link to="/login" className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-ds-text-1 hover:underline">
          Sign in <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  } else if (!isLoading && home.status === "error") {
    // Logic: a failed buyer load must not read as "0 buyers".
    notice = (
      <div role="status" className="flex items-center gap-2 rounded-[12px] border border-ds-border bg-ds-surface px-4 py-3 text-[13px] text-ds-text-2">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ds-error" aria-hidden />
        <span><span className="font-semibold text-ds-text-1">Couldn’t load your buyers.</span> Buyer numbers below may be incomplete. Refresh to retry.</span>
      </div>
    );
  } else if (!isLoading && usingMockData) {
    notice = (
      <div className="flex items-center gap-2 rounded-[12px] border border-ds-border bg-ds-surface px-4 py-3 text-[13px] text-ds-text-2">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-ds-warn" aria-hidden />
        <span><span className="font-semibold text-ds-text-1">Sample workspace.</span> Numbers are examples until you add a real listing.</span>
      </div>
    );
  }

  // Hero: live (active open house + today's visitors) / scheduled later today / none / setup.
  const today = useMemo(
    () => (usingMockData ? { state: "none", openHouse: null } : todaysOpenHouse({ openHouses, showcases, buyers, now })),
    [usingMockData, openHouses, showcases, buyers, now],
  );
  const heroState = needsFirstListing ? "setup" : today.state;

  // Daisy fix: Home "Share" / "QR" open the share sheet in one tap — for today's open-house
  // listing when there is one, otherwise the newest listing. No listing = keep the old links.
  const [shareMode, setShareMode] = useState(null);
  const shareShowcase = usingMockData || showcases.length === 0
    ? null
    : (showcases.find((s) => s.id === today.openHouse?.showcaseId) || showcases[0]);

  return (
    <>
    <RealtorHomeView
      greeting={firstName ? `Good ${partOfDay()}, ${firstName}` : `Good ${partOfDay()}`}
      dateLine={dateLine}
      range={range}
      onRangeChange={setRange}
      showSkeleton={showSkeleton}
      isLoading={isLoading}
      heroState={heroState}
      openHouse={today.openHouse}
      listingCount={listingCount}
      needsYou={model.needsYou}
      needsYouTotal={model.needsYouTotal}
      setupSteps={setupSteps}
      kpis={model.kpis}
      chart={model.chart}
      activity={model.activity}
      notice={notice}
      loadError={loadFailed}
      onRetry={retryLoad}
      onShare={shareShowcase ? setShareMode : undefined}
    />
    {shareMode && shareShowcase ? (
      <ShareModal
        showcase={shareShowcase}
        initialQr={shareMode === 'qr'}
        onClose={() => setShareMode(null)}
      />
    ) : null}
    </>
  );
}
