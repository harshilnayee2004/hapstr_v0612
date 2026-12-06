import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { X, Clock, MousePointerClick, Share2, Users, MessageSquare, Sun, Thermometer, Home, Heart, Phone, Mail, Globe, UtensilsCrossed, Sofa, BedDouble, Bath, Trees, MessageCircle } from "lucide-react";
import BuyerAIChatbot from "./BuyerAIChatbot";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import BuyerSummaryCard from "./BuyerSummaryCard";
import BuyerTourDetails from '@/components/buyer/BuyerTourDetails';
import BuyerTourInterpretation from "./BuyerTourInterpretation";
import BuyerTourMedia from "./BuyerTourMedia";
import PurchaseReadiness from "@/components/buyer/PurchaseReadiness";
import PropertiesViewedStrip, { buildPropertyViewedCard } from "./PropertiesViewedStrip";
import { getWorkspaceMemberCount, getBuyerViewedLeads } from "@/lib/buyerLeads";
import { listClassicWorkspaceComments, resolveLeadClassicWorkspaceId } from "@/lib/classicWorkspaceApi";
import {
  getDemoCommentsForShowcase,
  getDemoInvitesForShowcase,
  DEMO_INVITES,
} from "@/data/demoBuyerIntelligence";

function formatSec(s) {
  if (!s) return "0s";
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

function StatPill({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2 bg-secondary/60 rounded-lg px-3 py-2">
      <Icon className="w-3.5 h-3.5 text-primary shrink-0" />
      <div>
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className="text-xs font-semibold text-foreground">{value}</p>
      </div>
    </div>
  );
}

const ROOM_ICON = {
  general: Globe,
  kitchen: UtensilsCrossed,
  living_room: Sofa,
  master_bedroom: BedDouble,
  bathroom: Bath,
  outdoor: Trees,
};

function isListingSavedOrShared(bl) {
  if (!bl) return false;
  const savedIds = bl.saved_properties || [];
  return savedIds.includes(bl.showcase_id) || (bl.listing_shares || 0) > 0 || (bl.collaborators_count || 0) > 0;
}

export default function BuyerProfilePanel({
  lead,
  onClose,
  allLeads = [],
  showcasesOverride = [],
  isDemo = false,
}) {
  const [selectedShowcaseId, setSelectedShowcaseId] = useState(lead?.showcase_id);

  useEffect(() => {
    setSelectedShowcaseId(lead?.showcase_id);
  }, [lead?.id, lead?.showcase_id]);

  const { data: fetchedBuyerLeads = [] } = useQuery({
    queryKey: ['buyer-all-leads', lead?.email],
    queryFn: () => base44.entities.BuyerLead.filter({ email: lead.email }, '-created_date', 50),
    enabled: !!lead?.email && allLeads.length === 0,
  });

  const leadPool = allLeads.length > 0 ? allLeads : fetchedBuyerLeads;
  const viewedLeads = useMemo(
    () => getBuyerViewedLeads(lead, leadPool),
    [lead, leadPool],
  );
  const summaryLeads = viewedLeads.length > 0 ? viewedLeads : (lead?.showcase_id ? [lead] : []);
  const selectedListingLead = summaryLeads.find((l) => l.showcase_id === selectedShowcaseId) || summaryLeads[0] || lead;
  const activeShowcaseId = selectedListingLead?.showcase_id;

  const activeWorkspaceId = resolveLeadClassicWorkspaceId(selectedListingLead);

  const { data: commentResult } = useQuery({
    queryKey: ['buyer-comments', activeShowcaseId, activeWorkspaceId],
    queryFn: () => listClassicWorkspaceComments({
      showcase_id: activeShowcaseId,
      classicworkspace_id: activeWorkspaceId,
      limit: 500,
    }),
    enabled: !!activeShowcaseId && !isDemo,
  });

  const fetchedComments = commentResult?.comments ?? [];

  const { data: fetchedInvites = [] } = useQuery({
    queryKey: ['buyer-invites', activeShowcaseId],
    queryFn: () => base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: activeShowcaseId }),
    enabled: !!activeShowcaseId && !isDemo,
  });

  const comments = isDemo
    ? getDemoCommentsForShowcase(activeShowcaseId)
    : fetchedComments;

  const invites = isDemo
    ? getDemoInvitesForShowcase(activeShowcaseId)
    : fetchedInvites;

  const buyerShowcaseIds = [...new Set(summaryLeads.map((l) => l.showcase_id).filter(Boolean))];
  const { data: fetchedClassicWorkspaceInvites = [] } = useQuery({
    queryKey: ['buyer-invites-all', buyerShowcaseIds.join(',')],
    queryFn: async () => {
      const batches = await Promise.all(
        buyerShowcaseIds.map((id) => base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: id })),
      );
      return batches.flat();
    },
    enabled: buyerShowcaseIds.length > 0 && !isDemo,
  });
  const allClassicWorkspaceInvites = isDemo ? DEMO_INVITES : fetchedClassicWorkspaceInvites;

  const showcaseIds = [...new Set(summaryLeads.map((l) => l.showcase_id).filter(Boolean))];
  const { data: fetchedShowcases = [] } = useQuery({
    queryKey: ['showcases-for-buyer', showcaseIds.join(',')],
    queryFn: () => base44.entities.Showcase.list('-created_date', 200),
    enabled: showcaseIds.length > 0 && showcasesOverride.length === 0,
  });
  const showcases = showcasesOverride.length > 0 ? showcasesOverride : fetchedShowcases;

  if (!lead) return null;

  const activeLead = selectedListingLead;
  const activeShowcase = showcases.find(s => s.id === activeLead.showcase_id);
  const activeListingSaved = isListingSavedOrShared(activeLead);

  const viewedCards = summaryLeads.map((bl) => {
    const sc = showcases.find(s => s.id === bl.showcase_id);
    return buildPropertyViewedCard({
      showcaseId: bl.showcase_id,
      id: bl.id,
      title: sc?.title || bl.property_viewed || 'Unknown',
      beds: sc?.beds,
      baths: sc?.baths,
      price: sc?.price,
      thumbnail: sc?.thumbnail_url,
      lastActivity: bl.last_activity,
      source: bl.source || bl.traffic_source,
      memberCount: getWorkspaceMemberCount(bl, allClassicWorkspaceInvites, lead.lead_name),
    });
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border/60 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl relative">
        {/* Header */}
        <div className="sticky top-0 bg-card border-b border-border/50 px-6 py-4 flex items-start justify-between gap-4 z-10">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm shrink-0 mt-0.5">
              {lead.lead_name?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display font-bold text-foreground text-lg leading-tight">
                {lead.lead_name}
              </h2>
              <BuyerTourDetails lead={activeLead} className="mt-2" />
              {(lead.phone || lead.email) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2.5">
                  {lead.phone && (
                    <a href={`tel:${lead.phone}`} className="flex items-center gap-1.5 text-xs text-primary hover:underline">
                      <Phone className="w-3 h-3 shrink-0" />
                      {lead.phone}
                    </a>
                  )}
                  {lead.email && (
                    <a href={`mailto:${lead.email}`} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary truncate max-w-[220px]">
                      <Mail className="w-3 h-3 shrink-0" />
                      {lead.email}
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
          <PurchaseReadiness lead={activeLead} compact className="hidden sm:block shrink-0" />
          {lead.email && activeShowcaseId ? (
            <Link
              to={`/app/messages?showcase=${encodeURIComponent(activeShowcaseId)}&buyer=${encodeURIComponent(lead.email)}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Message
            </Link>
          ) : null}
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-secondary transition-colors shrink-0" aria-label="Close">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <PropertiesViewedStrip
            cards={viewedCards}
            selectedShowcaseId={selectedShowcaseId}
            onSelect={setSelectedShowcaseId}
          />

          {/* AI Summary — insights for the selected property */}
          <BuyerSummaryCard
            lead={activeLead}
            showcase={activeShowcase}
            listingCount={summaryLeads.length}
            readinessClassName="sm:hidden"
            isDemo={isDemo}
          />

          <BuyerTourMedia lead={activeLead} showcase={activeShowcase} isDemo={isDemo} />

          <BuyerTourInterpretation lead={activeLead} isDemo={isDemo} />

          {/* Favorited — only for the currently selected listing */}
          {activeListingSaved && (
            <div>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-pink-400" /> Saved / Favorited Listings
              </h3>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-2 px-3 py-2 bg-pink-500/10 border border-pink-500/20 rounded-lg">
                  <Heart className="w-3.5 h-3.5 text-pink-400 fill-pink-400 shrink-0" />
                  <span className="text-xs font-medium text-foreground">
                    {activeShowcase?.title || activeLead.property_viewed || "Unknown"}
                  </span>
                  {activeLead.listing_shares > 0 && (
                    <span className="text-[10px] text-pink-400/80">
                      {activeLead.listing_shares} share{activeLead.listing_shares > 1 ? 's' : ''}
                    </span>
                  )}
                  {(activeLead.saved_properties || []).includes(activeLead.showcase_id) && activeLead.listing_shares === 0 && (
                    <span className="text-[10px] text-pink-400/80">Saved</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Session Stats Grid */}
          <div>
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Session Signals</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <StatPill icon={Clock} label="Total Time" value={formatSec(activeLead.session_duration)} />
              <StatPill icon={MousePointerClick} label="Visits" value={activeLead.number_of_visits || 0} />
              <StatPill icon={Home} label="In 3D Model" value={formatSec(activeLead.model_time_spent)} />
              <StatPill icon={Share2} label="Shares" value={activeLead.listing_shares || 0} />
              <StatPill icon={Users} label="Collaborators" value={activeLead.collaborators_count || 0} />
              <StatPill icon={MessageSquare} label="AI Chats" value={activeLead.ai_chat_messages || 0} />
              <StatPill icon={Sun} label="Light Adjustments" value={activeLead.lighting_interactions || 0} />
              <StatPill icon={Thermometer} label="Temp Simulations" value={activeLead.temperature_simulations || 0} />
            </div>
          </div>

          {/* Discussion Activity */}
          {comments.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-primary" /> Discussion Activity
                <span className="ml-1 px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">{comments.length} comments</span>
              </h3>
              {/* Room breakdown */}
              <div className="flex flex-wrap gap-2 mb-3">
                {Object.entries(
                  comments.reduce((acc, c) => { acc[c.attachment || 'general'] = (acc[c.attachment || 'general'] || 0) + 1; return acc; }, {})
                ).sort((a, b) => b[1] - a[1]).map(([room, count]) => {
                  const RoomIcon = ROOM_ICON[room] || MessageSquare;
                  return (
                    <span key={room} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary text-xs text-foreground">
                      <RoomIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                      {room.replace('_', ' ')}
                      <span className="font-bold text-primary ml-1">{count}</span>
                    </span>
                  );
                })}
              </div>
              {/* Last 3 comments */}
              <div className="space-y-2">
                {comments.slice(0, 3).map(c => {
                  const RoomIcon = ROOM_ICON[c.attachment] || MessageSquare;
                  return (
                    <div key={c.id} className="bg-secondary/50 rounded-lg px-3 py-2 text-xs">
                      <div className="flex items-center gap-1.5 mb-1">
                        <RoomIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span className="text-muted-foreground capitalize">{(c.attachment || 'general').replace('_', ' ')}</span>
                      </div>
                      <p className="text-foreground leading-relaxed">"{c.content}"</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>

        {/* Sticky AI Chatbot — always visible at bottom of modal */}
        <div className="sticky bottom-0 z-20 bg-card border-t border-border/50 px-6 py-3">
          <BuyerAIChatbot lead={activeLead} showcase={activeShowcase} comments={comments} invites={invites} />
        </div>
      </div>
    </div>
  );
}