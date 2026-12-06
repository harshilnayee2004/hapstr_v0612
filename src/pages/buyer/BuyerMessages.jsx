import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import HapstrLogo from "@/components/brand/HapstrLogo";
import ThreadListItem from "@/components/messages/ThreadListItem";
import MessageThread from "@/components/messages/MessageThread";
import MessageListSkeleton from "@/components/messages/MessageListSkeleton";
import { defaultContentForMedia } from "@/lib/messageMedia";
import { buildVoiceIntentContext } from "@/lib/voiceIntentSignals";
import { useAuth } from "@/lib/AuthContext";
import { cleanListingText } from "@/lib/listingDetails";
import {
  ensureBuyerLeadsForHostListings,
  formatMessageTime,
  markThreadRead,
  unreadForRole,
} from "@/lib/hostRealtorChat";
import { isRequestedThreadPending, selectActiveThread } from "@/lib/messageThreadSelection";

function hostDisplayName(showcase) {
  return cleanListingText(showcase?.realtor_name) || "Listing agent";
}

function listingAddress(showcase, lead) {
  return (
    cleanListingText(showcase?.address)
    || cleanListingText(lead?.property_viewed)
    || cleanListingText(showcase?.title)
    || "Property"
  );
}

function dedupeByShowcase(leads) {
  const byShowcase = new Map();
  for (const lead of leads) {
    if (!lead.showcase_id || byShowcase.has(lead.showcase_id)) continue;
    byShowcase.set(lead.showcase_id, lead);
  }
  return Array.from(byShowcase.values());
}

export default function BuyerMessages() {
  const qc = useQueryClient();
  const { user: authUser, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const showcaseParam = searchParams.get("showcase");
  const [activeShowcaseId, setActiveShowcaseId] = useState(showcaseParam);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(Boolean(showcaseParam));

  const { data: user } = useQuery({
    queryKey: ["current-user"],
    queryFn: () => base44.auth.me(),
    enabled: isAuthenticated,
    initialData: authUser || undefined,
  });

  const linkQuery = useQuery({
    queryKey: ["buyer-messages-host-link", user?.email, showcaseParam],
    queryFn: () => ensureBuyerLeadsForHostListings(user, { preferShowcaseId: showcaseParam }),
    enabled: !!user?.email,
    staleTime: 30_000,
  });

  const { data: buyerLeads = [], isLoading: leadsLoading, isFetching: leadsFetching } = useQuery({
    queryKey: ["buyer-messages-leads", user?.email],
    queryFn: () => base44.entities.BuyerLead.filter({ email: user.email }, "-last_activity", 100),
    enabled: !!user?.email,
  });

  useEffect(() => {
    if (linkQuery.isSuccess) {
      qc.invalidateQueries({ queryKey: ["buyer-messages-leads", user?.email] });
    }
  }, [linkQuery.isSuccess, linkQuery.dataUpdatedAt, qc, user?.email]);

  const uniqueLeads = useMemo(() => dedupeByShowcase(buyerLeads), [buyerLeads]);
  const showcaseIds = useMemo(() => {
    const ids = uniqueLeads.map((l) => l.showcase_id).filter(Boolean);
    if (showcaseParam && !ids.includes(showcaseParam)) ids.push(showcaseParam);
    return ids;
  }, [uniqueLeads, showcaseParam]);

  const { data: showcases = [], isLoading: showcasesLoading, isFetching: showcasesFetching } = useQuery({
    queryKey: ["buyer-messages-showcases", showcaseIds.join(",")],
    queryFn: async () => {
      if (!showcaseIds.length) return [];
      const batches = await Promise.all(
        showcaseIds.map((id) =>
          base44.entities.Showcase.filter({ id }, "-created_date", 1).catch(() => []),
        ),
      );
      return batches.flat().filter(Boolean);
    },
    enabled: showcaseIds.length > 0,
  });

  const {
    data: allMessages = [],
    refetch,
    isLoading: messagesLoading,
    isFetching: messagesFetching,
  } = useQuery({
    queryKey: ["buyer-messages", user?.email],
    queryFn: () => base44.entities.Message.filter({ buyer_email: user.email }, "created_date", 1000),
    enabled: !!user?.email,
    refetchInterval: 8_000,
  });

  useEffect(() => {
    if (!user?.email) return undefined;
    return base44.entities.Message.subscribe(() => {
      qc.invalidateQueries({ queryKey: ["buyer-messages", user.email] });
    });
  }, [user?.email, qc]);

  const threads = useMemo(() => {
    const fromLeads = uniqueLeads
      .map((lead) => {
        const showcase = showcases.find((s) => s.id === lead.showcase_id);
        if (!showcase?.created_by_id) return null;
        const msgs = allMessages
          .filter((m) => m.showcase_id === lead.showcase_id)
          .sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
        const last = msgs[msgs.length - 1];
        return {
          showcaseId: lead.showcase_id,
          lead,
          showcase,
          messages: msgs,
          lastMessage: last?.content,
          lastAt: last?.created_date || lead.last_activity || lead.updated_date,
          unreadCount: unreadForRole(msgs, "buyer"),
          realtorName: hostDisplayName(showcase),
          photoUrl: cleanListingText(showcase.thumbnail_url) || null,
          address: listingAddress(showcase, lead),
        };
      })
      .filter(Boolean);

    // Deep-link from guest Message CTA before BuyerLead finishes linking.
    if (showcaseParam && !fromLeads.some((t) => t.showcaseId === showcaseParam)) {
      const showcase = showcases.find((s) => s.id === showcaseParam);
      if (showcase?.created_by_id) {
        const msgs = allMessages
          .filter((m) => m.showcase_id === showcaseParam)
          .sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
        fromLeads.unshift({
          showcaseId: showcaseParam,
          lead: { showcase_id: showcaseParam, property_viewed: listingAddress(showcase) },
          showcase,
          messages: msgs,
          lastMessage: msgs[msgs.length - 1]?.content,
          lastAt: msgs[msgs.length - 1]?.created_date,
          unreadCount: unreadForRole(msgs, "buyer"),
          realtorName: hostDisplayName(showcase),
          photoUrl: cleanListingText(showcase.thumbnail_url) || null,
          address: listingAddress(showcase),
        });
      }
    }

    return fromLeads.sort((a, b) => new Date(b.lastAt || 0) - new Date(a.lastAt || 0));
  }, [uniqueLeads, showcases, allMessages, showcaseParam]);

  useEffect(() => {
    if (showcaseParam) {
      setActiveShowcaseId(showcaseParam);
      setMobileThreadOpen(true);
    }
  }, [showcaseParam]);

  // A requested listing opens its own conversation or none — never another listing's thread.
  const requestedShowcaseId = activeShowcaseId || showcaseParam || null;
  const active = selectActiveThread({ threads, requestedKey: requestedShowcaseId });
  const deepLinkPending = isRequestedThreadPending({
    requestedKey: requestedShowcaseId,
    activeThread: active,
    isFetching: linkQuery.isFetching || leadsFetching || showcasesFetching || messagesFetching,
  });

  const loadingPending =
    !!user?.email &&
    (linkQuery.isLoading || leadsLoading || showcasesLoading || (leadsFetching && !buyerLeads.length) || messagesLoading) &&
    threads.length === 0;

  // Never leave mobile with both panes hidden (Message CTA bug).
  const showMobileThread = Boolean(mobileThreadOpen && active);

  useEffect(() => {
    if (mobileThreadOpen && !active && !loadingPending && !deepLinkPending) {
      setMobileThreadOpen(false);
    }
  }, [mobileThreadOpen, active, loadingPending, deepLinkPending]);

  useEffect(() => {
    if (!active?.messages?.length) return;
    markThreadRead(active.messages, "buyer").then(() => {
      qc.invalidateQueries({ queryKey: ["buyer-messages", user?.email] });
      qc.invalidateQueries({ queryKey: ["buyer-messages-unread", user?.email] });
    });
  }, [active?.showcaseId, active?.messages?.length, qc, user?.email]);

  const handleSelect = (showcaseId) => {
    setActiveShowcaseId(showcaseId);
    setMobileThreadOpen(true);
    if (showcaseParam !== showcaseId) {
      setSearchParams(showcaseId ? { showcase: showcaseId } : {}, { replace: true });
    }
  };

  const handleSend = async (content, mediaFields = {}) => {
    if (!active || !user?.email) return;
    const text = content.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name);
    await base44.entities.Message.create({
      showcase_id: active.showcaseId,
      showcase_title: active.showcase?.title || active.lead.property_viewed || "",
      realtor_id: active.showcase?.created_by_id || "",
      buyer_email: user.email,
      buyer_name: user.full_name,
      sender_role: "buyer",
      sender_name: user.full_name,
      content: text,
      read_by_realtor: false,
      read_by_buyer: true,
      ...mediaFields,
    });
    refetch();
    qc.invalidateQueries({ queryKey: ["messages-realtor"] });
  };

  if (!isAuthenticated) {
    const redirect = `/my-properties/messages${showcaseParam ? `?showcase=${encodeURIComponent(showcaseParam)}` : ""}`;
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-6 text-center bg-[#F7F3EE]">
        <HapstrLogo height={28} variant="ink" />
        <p className="text-[15px] font-semibold text-[#14161C]">Sign in to message the host</p>
        <p className="text-[13px] text-[#6F6A63] max-w-xs">
          Your tour folder stays private — sign in so the listing agent can reply.
        </p>
        <Link
          to={`/login?redirect=${encodeURIComponent(redirect)}`}
          className="mt-2 inline-flex min-h-11 items-center rounded-full bg-[#14161C] px-5 text-[13px] font-semibold text-[#F7F3EE]"
        >
          Continue
        </Link>
      </div>
    );
  }

  const listPane = (
    <div
      className={`w-full sm:w-80 shrink-0 border-r border-[#E4DCD2] bg-white flex-col min-h-0 ${
        showMobileThread ? "hidden sm:flex" : "flex"
      }`}
    >
      <div className="p-4 border-b border-[#E4DCD2] shrink-0">
        <h1 className="font-display text-lg font-bold text-[#14161C]">Messages</h1>
        <p className="text-xs text-[#6F6A63] mt-0.5">Talk with the listing agent for homes you toured</p>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {loadingPending ? (
          <MessageListSkeleton />
        ) : threads.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4DCD2] bg-[#F7F3EE]">
              <HapstrLogo height={22} variant="ink" />
            </div>
            <p className="text-sm font-medium text-[#1A1A2E]">No conversations yet</p>
            <p className="mt-1 text-xs text-[#8A847C]">
              Scan an open-house QR or open a toured home — the host realtor will show up here automatically.
            </p>
            <Link
              to="/my-properties/open-houses"
              className="mt-4 inline-flex text-xs font-semibold text-[#14161C] underline"
            >
              Your open houses
            </Link>
          </div>
        ) : (
          threads.map((t) => (
            <ThreadListItem
              key={t.showcaseId}
              name={t.address}
              photoUrl={t.photoUrl}
              subtitle={t.realtorName}
              lastMessage={t.lastMessage}
              timeLabel={formatMessageTime(t.lastAt)}
              unreadCount={t.unreadCount}
              active={active?.showcaseId === t.showcaseId}
              onClick={() => handleSelect(t.showcaseId)}
            />
          ))
        )}
      </div>
    </div>
  );

  const threadPane = (
    <div
      className={`flex-1 min-w-0 flex-col min-h-0 bg-[#F7F3EE] ${
        showMobileThread ? "flex" : "hidden sm:flex"
      }`}
    >
      {(loadingPending && showcaseParam) || deepLinkPending ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#6F6A63]" />
          <p className="text-sm text-[#6F6A63]">Opening chat with the host…</p>
        </div>
      ) : active ? (
        <>
          <div className="px-3 py-3 border-b border-[#E4DCD2] bg-white shrink-0 flex items-center gap-2.5">
            <button
              type="button"
              className="sm:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E4DCD2] text-[#6F6A63]"
              onClick={() => {
                setMobileThreadOpen(false);
                setSearchParams({}, { replace: true });
              }}
              aria-label="Back to conversations"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="font-semibold text-[#14161C] text-[15px] truncate">
                {active.realtorName || "Listing agent"}
              </p>
              <p className="text-[12px] text-[#6F6A63] truncate">{active.address}</p>
            </div>
          </div>
          <MessageThread
            messages={active.messages}
            currentRole="buyer"
            onSend={handleSend}
            placeholder="Message the listing agent…"
            intentContext={buildVoiceIntentContext({
              showcase: active.showcase,
              user,
              context: "buyer_messages",
            })}
          />
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4DCD2] bg-white">
            <HapstrLogo height={22} variant="ink" />
          </div>
          <p className="text-sm font-medium text-[#1A1A2E]">Select a home</p>
          <p className="max-w-xs text-xs text-[#8A847C]">
            Choose a toured property to message the host realtor.
          </p>
        </div>
      )}
    </div>
  );

  return (
    // Daisy fix: h-full never resolved inside WorkspaceMain's min-h-full scroll wrapper, so the inbox
    // stopped halfway down the screen. Pin it to the scroll area instead (minus the phone tab bar),
    // flush with the 64px + 1px-border tab bar. The list and the thread each scroll on their own; the composer stays at the bottom.
    <div className="absolute inset-x-0 top-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] flex min-h-0 max-w-full overflow-hidden bg-[#F7F3EE] lg:bottom-0">
      {listPane}
      {threadPane}
    </div>
  );
}
