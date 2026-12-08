import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, MessageSquare, Plus, RotateCw, Search, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import IntentBadge from "@/components/IntentBadge";
import ThreadListItem from "@/components/messages/ThreadListItem";
import MessageThread from "@/components/messages/MessageThread";
import MessageListSkeleton from "@/components/messages/MessageListSkeleton";
import {
  useWorkspaceShowcases,
  useWorkspaceBuyerLeads,
  useWorkspaceMessages,
} from "@/hooks/useWorkspaceData";
import { useWorkspaceMode } from "@/hooks/useWorkspaceMode";
import { defaultContentForMedia } from "@/lib/messageMedia";
import { THREAD_FILTERS, filterThreads } from "@/lib/realtorThreadFilters";
import { scopeThreadsToShowcase, selectActiveThread } from "@/lib/messageThreadSelection";
import {
  formatMessageTime,
  markThreadRead,
  threadKey,
  unreadForRole,
} from "@/lib/hostRealtorChat";

export default function Messages() {
  const { isDemo } = useWorkspaceMode();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeKey, setActiveKey] = useState(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [demoMessages, setDemoMessages] = useState(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeQuery, setComposeQuery] = useState("");
  const [threadQuery, setThreadQuery] = useState("");
  const [threadFilter, setThreadFilter] = useState("all");

  const showcaseParam = searchParams.get("showcase");
  const buyerParam = (searchParams.get("buyer") || searchParams.get("email") || "").toLowerCase();

  // Reuse the signed-in user from AuthContext instead of a second auth.me() round trip.
  const user = useCurrentUser();

  const { data: showcases = [], isLoading: showcasesLoading, isError: showcasesError, refetch: refetchShowcases } = useWorkspaceShowcases();
  const { rawLeads: buyerLeads = [], isLoading: leadsLoading } = useWorkspaceBuyerLeads({ expanded: false });
  const { data: allMessages = [], refetch, demoRealtorId, isLoading: messagesLoading, isError: messagesError } = useWorkspaceMessages();

  const messages = demoMessages ?? allMessages;
  const showcaseIds = useMemo(() => showcases.map((s) => s.id), [showcases]);

  useEffect(() => {
    if (!user?.id || isDemo) return undefined;
    return base44.entities.Message.subscribe(() => {
      qc.invalidateQueries({ queryKey: ["messages-realtor", user.id] });
    });
  }, [user?.id, isDemo, qc]);

  const allThreads = useMemo(() => {
    return buyerLeads
      .filter((l) => showcaseIds.includes(l.showcase_id) && l.email)
      .map((lead) => {
        const showcase = showcases.find((s) => s.id === lead.showcase_id);
        const key = threadKey(lead.showcase_id, lead.email);
        const msgs = messages
          .filter(
            (m) => m.showcase_id === lead.showcase_id && String(m.buyer_email || "").toLowerCase() === String(lead.email || "").toLowerCase(),
          )
          .sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
        const last = msgs[msgs.length - 1];
        return {
          key,
          lead,
          showcase,
          messages: msgs,
          hasBuyerMessage: msgs.some((m) => m.sender_role === "buyer"),
          lastMessage: last?.content,
          lastAt: last?.created_date || lead.last_activity || lead.updated_date,
          unreadCount: unreadForRole(msgs, "realtor"),
          photoUrl: showcase?.thumbnail_url || null,
        };
      })
      .sort((a, b) => {
        const unreadDiff = (b.unreadCount || 0) - (a.unreadCount || 0);
        if (unreadDiff) return unreadDiff;
        return new Date(b.lastAt || 0) - new Date(a.lastAt || 0);
      });
  }, [buyerLeads, showcaseIds, showcases, messages]);

  // ?showcase= scopes the whole screen to that listing: its threads or an empty state, never another listing's.
  const threads = useMemo(() => scopeThreadsToShowcase(allThreads, showcaseParam), [allThreads, showcaseParam]);

  // Search / filter only changes the list; the open conversation is chosen from `threads`.
  const visibleThreads = useMemo(
    () => filterThreads(threads, { query: threadQuery, filter: threadFilter }),
    [threads, threadQuery, threadFilter],
  );
  const showThreadTools = threads.length >= 3 || threadQuery !== "" || threadFilter !== "all";

  const grouped = useMemo(() => {
    const map = new Map();
    for (const t of visibleThreads) {
      const pid = t.showcase?.id || t.lead.showcase_id || "unknown";
      if (!map.has(pid)) {
        map.set(pid, {
          propertyId: pid,
          title: t.showcase?.title || t.showcase?.address || t.lead.property_viewed || "Property",
          address: t.showcase?.address || t.lead.property_viewed || "",
          photoUrl: t.photoUrl,
          threads: [],
        });
      }
      map.get(pid).threads.push(t);
    }
    return Array.from(map.values());
  }, [visibleThreads]);

  useEffect(() => {
    if (!showcaseParam || !buyerParam) return;
    const key = threadKey(showcaseParam, buyerParam);
    if (threads.some((t) => t.key === key)) {
      setActiveKey(key);
      setMobileThreadOpen(true);
    }
  }, [showcaseParam, buyerParam, threads]);

  // Deep link (?showcase=&buyer=) opens that thread or none — never a different buyer/listing.
  const requestedKey = activeKey || (showcaseParam && buyerParam ? threadKey(showcaseParam, buyerParam) : null);
  const active = selectActiveThread({
    threads,
    requestedKey,
    keyOf: (t) => t.key,
    allowDefault: !mobileThreadOpen,
  });

  useEffect(() => {
    if (!active?.messages?.length || isDemo) return;
    markThreadRead(active.messages, "realtor").then(() => {
      qc.invalidateQueries({ queryKey: ["messages-realtor", user?.id] });
      qc.invalidateQueries({ queryKey: ["realtor-messages-unread", user?.id] });
    });
  }, [active?.key, active?.messages?.length, isDemo, qc, user?.id]);

  const handleSelect = (key) => {
    setActiveKey(key);
    setMobileThreadOpen(true);
    const [showcase, email] = key.split("::");
    setSearchParams({ showcase, buyer: email }, { replace: true });
  };

  const handleSend = async (content, mediaFields = {}) => {
    if (!active) return;
    const text = content.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name);

    if (isDemo) {
      const newMsg = {
        id: `demo-msg-${Date.now()}`,
        showcase_id: active.lead.showcase_id,
        showcase_title: active.showcase?.title || active.lead.property_viewed || "",
        realtor_id: demoRealtorId,
        buyer_email: active.lead.email,
        buyer_name: active.lead.lead_name,
        sender_role: "realtor",
        sender_name: "Demo Agent",
        content: text,
        created_date: new Date().toISOString(),
        read_by_buyer: false,
        read_by_realtor: true,
        ...mediaFields,
      };
      setDemoMessages([...(demoMessages ?? allMessages), newMsg]);
      return;
    }

    await base44.entities.Message.create({
      showcase_id: active.lead.showcase_id,
      showcase_title: active.showcase?.title || active.lead.property_viewed || "",
      realtor_id: user.id,
      buyer_email: active.lead.email,
      buyer_name: active.lead.lead_name,
      sender_role: "realtor",
      sender_name: user.full_name,
      content: text,
      read_by_buyer: false,
      read_by_realtor: true,
      ...mediaFields,
    });
    refetch();
    qc.invalidateQueries({ queryKey: ["buyer-messages"] });
  };

  const composeCandidates = useMemo(() => {
    const q = composeQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (!q) return true;
      const hay = `${t.lead.lead_name || ""} ${t.lead.email || ""} ${t.showcase?.title || ""} ${t.showcase?.address || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [threads, composeQuery]);

  const loading = (showcasesLoading || leadsLoading || messagesLoading) && threads.length === 0;
  // A failed fetch must not read as "No messages yet".
  const loadFailed = !loading && threads.length === 0 && Boolean(showcasesError || messagesError);
  // Daisy fix: threads built from buyer leads can still render when the messages call failed;
  // say so instead of showing every buyer as "No messages yet".
  const partialFail = !loading && threads.length > 0 && Boolean(showcasesError || messagesError);

  const listPane = (
    <div className={`w-full sm:w-80 shrink-0 border-r border-[#E4DCD2] bg-white flex flex-col min-h-0 ${mobileThreadOpen ? "hidden sm:flex" : "flex"}`}>
      <div className="p-4 border-b border-[#E4DCD2] shrink-0 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-lg font-bold text-[#14161C]">Messages</h1>
          <p className="text-xs text-[#6F6A63] mt-0.5">Buyers who visited your listings</p>
        </div>
        <button
          type="button"
          onClick={() => setComposeOpen(true)}
          className="tap44 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#14161C] px-3 text-xs font-semibold text-[#F7F3EE] shrink-0"
          title="Start a conversation"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New</span>
        </button>
      </div>
      {showThreadTools && !loading && !loadFailed ? (
        <div className="shrink-0 space-y-2 border-b border-[#E4DCD2] px-3 pb-2 pt-3" data-testid="thread-tools">
          <div className="hk-field">
            <Search className="hk-field-icon" aria-hidden />
            <input
              type="search"
              value={threadQuery}
              onChange={(e) => setThreadQuery(e.target.value)}
              aria-label="Search conversations"
              placeholder="Search buyers or addresses"
              className={`hk-input ${threadQuery ? "hk-has-clear" : ""}`}
            />
            {threadQuery ? (
              <button type="button" onClick={() => setThreadQuery("")} aria-label="Clear search" className="hk-clear">
                <X className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>
          <div role="group" aria-label="Filter conversations" className="hk-chips">
            {THREAD_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={threadFilter === f.id}
                onClick={() => setThreadFilter(f.id)}
                className="hk-chip"
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {partialFail ? (
        <div role="alert" className="mx-2 mt-2 flex items-center gap-2 rounded-xl border border-[#F3D4D4] bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#7F1D1D]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden />
          <span className="min-w-0 flex-1 leading-snug">Couldn&apos;t load messages. Your chats are safe.</span>
          <button
            type="button"
            onClick={() => { refetchShowcases?.(); refetch?.(); }}
            className="tap44 shrink-0 rounded-full px-2 py-1 text-[13px] font-semibold text-[#7F1D1D] underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      ) : null}
      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {loading ? (
          <MessageListSkeleton />
        ) : loadFailed ? (
          <div className="hk-empty hk-plain" role="alert">
            <span className="hk-empty-icon text-[#A3231B]" aria-hidden><AlertTriangle className="h-4 w-4" /></span>
            <p className="hk-empty-title">Couldn&apos;t load your messages</p>
            <p className="hk-empty-body">Your chats are safe. Check your connection and try again.</p>
            <div className="hk-empty-actions">
              <button type="button" onClick={() => { refetchShowcases?.(); refetch?.(); }} className="hk-btn">
                <RotateCw className="h-4 w-4" aria-hidden />
                Retry
              </button>
            </div>
          </div>
        ) : threads.length === 0 ? (
          <div className="hk-empty hk-plain">
            <span className="hk-empty-icon" aria-hidden><MessageSquare className="h-4 w-4" /></span>
            <p className="hk-empty-title">{showcaseParam ? "No conversations for this listing yet" : "No messages yet"}</p>
            <p className="hk-empty-body">
              {showcaseParam ? "Buyers who message about this listing will appear here." : "Buyers who visit your open houses will appear here."}
            </p>
            <div className="hk-empty-actions flex-col items-center">
              <button type="button" onClick={() => setComposeOpen(true)} className="hk-btn hk-btn-primary">
                <Plus className="h-4 w-4" aria-hidden />
                Start a conversation
              </button>
              {showcaseParam ? (
                <Link to="/app/messages" className="hk-link">View all conversations</Link>
              ) : (
                <Link to="/app/open-houses" className="hk-link">Open house activity</Link>
              )}
            </div>
          </div>
        ) : visibleThreads.length === 0 ? (
          <div className="hk-empty hk-plain" data-testid="no-thread-match">
            <span className="hk-empty-icon" aria-hidden><Search className="h-4 w-4" /></span>
            <p className="hk-empty-title">No conversations match</p>
            <p className="hk-empty-body">Try another name or address.</p>
            <div className="hk-empty-actions">
              <button type="button" onClick={() => { setThreadQuery(""); setThreadFilter("all"); }} className="hk-btn">
                Clear search and filter
              </button>
            </div>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.propertyId} className="space-y-1">
              <p className="truncate px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#5B5666]">
                {group.address || group.title}
              </p>
              {group.threads.map((t) => (
                <ThreadListItem
                  key={t.key}
                  name={t.lead.lead_name || t.lead.email}
                  // Daisy polish: the group header above already names the home, so each row skips the repeat.
                  subtitle={(t.showcase?.address || t.showcase?.title) === (group.address || group.title) ? null : (t.showcase?.address || t.showcase?.title || t.lead.property_viewed || "Property")}
                  photoUrl={null}
                  lastMessage={t.lastMessage}
                  timeLabel={formatMessageTime(t.lastAt)}
                  unreadCount={t.unreadCount}
                  waiting={!t.hasBuyerMessage && t.messages.length > 0}
                  intentScore={t.lead.buyer_intent_score ?? 0}
                  active={active?.key === t.key}
                  onClick={() => handleSelect(t.key)}
                />
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );

  const threadPane = (
    <div className={`flex-1 min-w-0 flex-col min-h-0 bg-[#F7F3EE] ${mobileThreadOpen && active ? "flex" : "hidden sm:flex"}`}>
      {active ? (
        <>
          <div className="px-4 py-3.5 border-b border-[#E4DCD2] bg-white/80 backdrop-blur shrink-0 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                className="sm:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4DCD2] text-[#6F6A63]"
                onClick={() => {
                  setMobileThreadOpen(false);
                  setSearchParams({}, { replace: true });
                }}
                aria-label="Back to conversations"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#14161C] text-[12px] font-bold text-[#F7F3EE]">
                {String(active.lead.lead_name || active.lead.email || "?")
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-[#14161C] text-[15px] truncate">
                  {active.lead.lead_name || active.lead.email || "Buyer"}
                </p>
                <p className="text-[13px] text-[#6F6A63] truncate">
                  {active.showcase?.address || active.lead.property_viewed || active.showcase?.title || "Property"}
                </p>
              </div>
            </div>
            <IntentBadge score={active.lead.buyer_intent_score ?? 0} friendly />
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <MessageThread
              messages={active.messages}
              currentRole="realtor"
              onSend={handleSend}
              placeholder="Message buyer…"
            />
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4DCD2] bg-white">
            <MessageSquare className="h-5 w-5 text-[#8A847C]" />
          </div>
          <p className="text-[15px] font-medium text-[#14161C]">Select a conversation</p>
          <p className="text-[13px] text-[#6F6A63] max-w-xs">
            Pick a buyer on the left to reply, or start a new message.
          </p>
        </div>
      )}
    </div>
  );

  return (
    // Daisy fix: h-full never resolved inside the min-h scroll wrapper, so the inbox stopped halfway
    // down the screen. Pin it to the scroll area instead (minus the phone tab bar).
    <div className="absolute inset-x-0 top-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex min-h-0 bg-[#F7F3EE] lg:bottom-0">
      {listPane}
      {threadPane}

      {composeOpen ? (
        <div className="absolute inset-0 z-40 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <p className="font-semibold text-sm text-foreground">Start a conversation</p>
              <button type="button" onClick={() => setComposeOpen(false)} className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3">
              <input
                value={composeQuery}
                onChange={(e) => setComposeQuery(e.target.value)}
                placeholder="Search buyers or addresses…"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
            </div>
            <div className="max-h-72 overflow-y-auto px-2 pb-3 space-y-1">
              {composeCandidates.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-muted-foreground">
                  No signed-in visitors yet. Share your open-house QR — buyers appear here after they tour.
                </p>
              ) : (
                composeCandidates.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      handleSelect(t.key);
                      setComposeOpen(false);
                      setComposeQuery("");
                    }}
                    className="w-full rounded-xl px-3 py-2.5 text-left hover:bg-secondary"
                  >
                    <p className="text-sm font-semibold text-foreground truncate">{t.lead.lead_name || t.lead.email}</p>
                    <p className="text-xs text-muted-foreground truncate">{t.showcase?.address || t.showcase?.title || t.lead.property_viewed}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
