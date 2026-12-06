import { useState, useMemo } from 'react';
import { Users, ChevronDown, ChevronUp } from 'lucide-react';
import IntentBadge from '../IntentBadge';
import BuyerProfilePanel from '../buyer/BuyerProfilePanel';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import { useWorkspaceBuyerLeads, useWorkspaceShowcases } from '@/hooks/useWorkspaceData';
import { getDemoLeadsForShowcase } from '@/data/demoBuyerIntelligence';

const READINESS_DOTS = {
  "Browsing": "bg-gray-400",
  "Evaluating": "bg-yellow-400",
  "Serious": "bg-orange-400",
  "Ready to Buy": "bg-emerald-400"
};

export default function ListingBuyerIntel({ showcase }) {
  const { isDemo } = useWorkspaceMode();
  const [expanded, setExpanded] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);

  const { rawLeads: workspaceLeads = [], isLoading: loadingWorkspace } = useWorkspaceBuyerLeads({ expanded: false });
  const { data: showcases = [] } = useWorkspaceShowcases();

  const demoLeads = useMemo(
    () => (showcase?.id ? getDemoLeadsForShowcase(showcase.id) : []),
    [showcase?.id],
  );

  const productionLeads = workspaceLeads.filter((l) => l.showcase_id === showcase?.id);
  const allLeads = isDemo ? demoLeads : productionLeads;
  const isLoading = !isDemo && loadingWorkspace && expanded;

  return (
    <>
      <div className="mt-3 border-t border-border/40 pt-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-between text-xs font-semibold text-foreground hover:text-primary transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary" />
            Interested Buyers
            {allLeads.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-bold">
                {allLeads.length}
              </span>
            )}
          </span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
        </button>

        {expanded && (
          <div className="mt-2 space-y-1.5 max-h-52 overflow-y-auto">
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <div key={i} className="h-10 bg-secondary rounded-lg animate-pulse" />
              ))
            ) : allLeads.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                No buyer leads yet for this listing
              </p>
            ) : (
              allLeads.map(lead => (
                <button
                  key={lead.id}
                  onClick={() => setSelectedLead(lead)}
                  className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors text-left"
                >
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                    {lead.lead_name?.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${READINESS_DOTS[lead.purchase_readiness] || 'bg-gray-400'}`} />
                      <p className="text-xs font-medium text-foreground truncate">{lead.lead_name}</p>
                    </div>
                    <p className="text-[10px] text-muted-foreground">{lead.purchase_readiness || 'Browsing'} · {lead.buyer_profile_type || 'Unknown'}</p>
                  </div>
                  <div className="shrink-0">
                    <IntentBadge score={lead.buyer_intent_score} />
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {selectedLead && (
        <BuyerProfilePanel
          lead={selectedLead}
          allLeads={workspaceLeads}
          showcasesOverride={showcases}
          isDemo={isDemo}
          onClose={() => setSelectedLead(null)}
        />
      )}
    </>
  );
}
