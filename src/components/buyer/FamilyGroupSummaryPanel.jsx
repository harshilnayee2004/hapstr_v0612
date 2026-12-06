import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X, Users } from 'lucide-react';
import FamilyGroupSummaryCard from './FamilyGroupSummaryCard';
import DecisionJourneyRoulettePanel from './DecisionJourneyRoulettePanel';
import PropertiesViewedStrip, { buildPropertyViewedCard } from './PropertiesViewedStrip';
import { BuyerProfileBadges } from './BuyerSummaryCard';
import WorkspaceAnalytics from '../workspace/WorkspaceAnalytics';
import { buildMemberSummaries, buildFamilyGroupSummaryBullets } from '@/lib/familyGroupSummary';
import { buildDecisionJourney } from '@/lib/buyerDecisionJourney';
import { getDemoCommentsForShowcase } from '@/data/demoBuyerIntelligence';
import { listClassicWorkspaceComments, resolveLeadClassicWorkspaceId } from '@/lib/classicWorkspaceApi';
import { buyerViewUrl } from '@/lib/buyerViewNavigation';
import { useWorkspaceShowcases } from '@/hooks/useWorkspaceData';

export default function FamilyGroupSummaryPanel({
  familyGroup,
  onClose,
  isDemo = false,
}) {
  const members = familyGroup?._familyMembers || [];
  const primaryLead = familyGroup?._primaryLead || members[0] || familyGroup;
  const showcaseId = familyGroup?.showcase_id;
  const propertyTitle = familyGroup?.property_viewed || 'this listing';
  const [selectedShowcaseId, setSelectedShowcaseId] = useState(showcaseId);
  const { data: showcases = [] } = useWorkspaceShowcases();
  const showcase = useMemo(
    () => showcases.find((s) => s.id === (selectedShowcaseId || showcaseId)) || null,
    [showcases, selectedShowcaseId, showcaseId],
  );

  const workspaceId = resolveLeadClassicWorkspaceId(primaryLead);

  const { data: commentResult } = useQuery({
    queryKey: ['workspace-summary-comments', showcaseId, workspaceId],
    queryFn: () => listClassicWorkspaceComments({
      showcase_id: showcaseId,
      classicworkspace_id: workspaceId,
      limit: 500,
    }),
    enabled: !!showcaseId && !isDemo,
  });

  const fetchedComments = commentResult?.comments ?? [];
  const comments = isDemo ? getDemoCommentsForShowcase(showcaseId) : fetchedComments;
  const memberSummaries = useMemo(() => buildMemberSummaries(members), [members]);
  const summaryBullets = useMemo(
    () => buildFamilyGroupSummaryBullets(members, comments),
    [members, comments],
  );
  const decisionJourney = useMemo(
    () => buildDecisionJourney(members, comments),
    [members, comments],
  );

  const viewedCards = useMemo(() => {
    const ids = [...new Set(members.map((member) => member.showcase_id).filter(Boolean))];
    if (ids.length === 0 && showcaseId) ids.push(showcaseId);

    return ids.map((id) => {
      const sc = showcases.find((item) => item.id === id);
      const groupMembers = members.filter((member) => member.showcase_id === id);
      const latestActivity = groupMembers.reduce((latest, member) => {
        const time = new Date(member.last_activity || member.created_date || 0).getTime();
        return Math.max(latest, time);
      }, 0);

      return buildPropertyViewedCard({
        showcaseId: id,
        id: groupMembers[0]?.id || familyGroup.id,
        title: sc?.title || propertyTitle,
        beds: sc?.beds,
        baths: sc?.baths,
        price: sc?.price,
        thumbnail: sc?.thumbnail_url,
        lastActivity: latestActivity ? new Date(latestActivity).toISOString() : null,
        memberCount: Math.max(groupMembers.length, 1),
      });
    });
  }, [members, showcases, showcaseId, propertyTitle, familyGroup.id]);

  if (!familyGroup) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border/60 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl relative">
        <div className="sticky top-0 bg-card border-b border-border/50 px-6 py-4 flex items-start justify-between gap-4 z-10">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">
              Collaborative Group
            </p>
            <h2 className="font-display font-bold text-foreground text-lg leading-tight truncate">
              {familyGroup.lead_name}
            </h2>
            <BuyerProfileBadges lead={primaryLead} className="mt-2" />
            {memberSummaries.length > 1 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {memberSummaries.map((member) => (
                  <span
                    key={member.id || member.name}
                    className="inline-flex items-center gap-2 rounded-full bg-secondary/50 px-3 py-1 text-xs text-foreground"
                  >
                    <Users className="w-3.5 h-3.5 text-primary" />
                    {member.name}
                    <span className="text-muted-foreground">· {member.readiness}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-secondary transition-colors shrink-0"
            aria-label="Close family summary"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <PropertiesViewedStrip
            cards={viewedCards}
            selectedShowcaseId={selectedShowcaseId || showcaseId}
            onSelect={setSelectedShowcaseId}
          />

          <FamilyGroupSummaryCard
            bullets={summaryBullets}
            loading={false}
            familyGroupId={familyGroup.id}
            showcaseId={showcase?.id || showcaseId}
            showcase={showcase}
            primaryLead={primaryLead}
            isDemo={isDemo}
          />

          <section className="rounded-2xl border border-border/60 bg-card overflow-hidden shadow-sm">
            <div className="px-5 sm:px-6 py-4 border-b border-border/50 bg-secondary/20">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
                Decision Journey
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Who decides, what is blocked, and what needs action
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <DecisionJourneyRoulettePanel
                journey={decisionJourney}
                propertyTitle={showcase?.title || propertyTitle}
                compact
              />
            </div>
          </section>

          {showcaseId && members.length > 1 && (
            <section className="rounded-2xl border border-border/60 bg-card overflow-hidden shadow-sm">
              <div className="px-5 sm:px-6 py-4 border-b border-border/50">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-primary" />
                  Family Workspace Collaboration
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Pins, comments, and activity from the shared workspace
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <WorkspaceAnalytics
                  showcase={{
                    id: showcaseId,
                    view_count: familyGroup.view_count || familyGroup.number_of_visits || 0,
                  }}
                  workspaceId={workspaceId}
                  isDemo={isDemo}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
