import {
  Send, Layers, Users, Eye, Heart, UserPlus, MessageCircle, Wrench, Trophy, ChevronRight, Info,
} from "lucide-react";

const GROUPS = [
  { label: "You Took Action", color: "#1A1A2E", bar: "#1A1A2E", iconBg: "rgba(255,61,139,0.12)" },
  { label: "Buyers Engaged", color: "#2563eb", bar: "#3b82f6", iconBg: "rgba(59,130,246,0.12)" },
  { label: "Buyers Collaborated", color: "#059669", bar: "#10b981", iconBg: "rgba(16,185,129,0.12)" },
  { label: "Result", color: "#d97706", bar: "#f59e0b", iconBg: "rgba(245,158,11,0.15)" },
];

export default function ImpactWorkflowCard({ metrics }) {
  const steps = [
    { group: 0, icon: Send, value: metrics.socialShareActions ?? '—', label: "Listing Shared", sub: "Realtor used social sharing", source: "Social media" },
    { group: 0, icon: Layers, value: metrics.openHouseQrScans ?? '—', label: "Open House", sub: "Visits through open house QR codes", source: "QR code scanned" },
    { group: 0, icon: Users, value: metrics.generatedLinksCopied ?? '—', label: "Direct Shares", sub: "Generated links copied for sharing", source: "Copied link · mixed channels" },
    { group: 1, icon: Eye, value: metrics.totalViews, label: "Views", sub: "Total listing views", source: "All platforms" },
    { group: 1, icon: Heart, value: metrics.totalEngaged, label: "Interactions", sub: "People engaged", source: "Listing page activity" },
    { group: 2, icon: UserPlus, value: metrics.familyInviters, label: "Family Invited", sub: "Invited to workspace", source: "Buyer workspaces" },
    { group: 2, icon: MessageCircle, value: metrics.messagers, label: "Messages & Questions", sub: "People reached out", source: "Messages in workspaces" },
    { group: 2, icon: Wrench, value: metrics.prosInvited, label: "Pros Invited", sub: "Contractors / Designers", source: "Collaborations" },
    { group: 3, icon: Trophy, value: metrics.dealsClosed, label: "Deal Closed", sub: "Congratulations!", source: "Closed deals" },
  ];

  const groupedSteps = GROUPS.map((_, gi) => steps.filter((s) => s.group === gi));

  return (
    <div className="bg-white border border-black/5 rounded-2xl p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4 mb-1">
        <h2 className="font-display font-bold text-lg" style={{ color: '#1a1a2e' }}>Your Impact Workflow</h2>
        <button
          type="button"
          title="Shares, open-house visits, and copied links come from your listings. Views and engagement come from buyer activity. Family, messages, and deals come from buyer workspaces."
          className="hidden sm:flex items-center gap-1 text-xs shrink-0 hover:opacity-70 transition-opacity"
          style={{ color: '#9ca3af' }}
        >
          <Info className="w-3.5 h-3.5" /> How is this calculated?
        </button>
      </div>
      <p className="text-xs mb-6" style={{ color: '#9ca3af' }}>
        See how your actions drive buyers from discovery to deal.
      </p>

      <div className="overflow-x-auto pb-1 -mx-1 px-1">
        <div className="flex items-start gap-3 min-w-max">
          {groupedSteps.map((groupSteps, gi) => {
            const group = GROUPS[gi];
            const isLastGroup = gi === groupedSteps.length - 1;

            return (
              <div key={group.label} className="flex items-start shrink-0">
                <div className="flex flex-col">
                  <div className="mb-3 min-h-[36px]">
                    <p className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap" style={{ color: group.color }}>
                      {group.label}
                    </p>
                    <div className="h-0.5 mt-1.5 rounded-full w-full" style={{ background: group.bar, opacity: 0.45 }} />
                  </div>

                  <div className="flex items-stretch">
                    {groupSteps.map((step, si) => {
                      const Icon = step.icon;
                      const isLastInGroup = si === groupSteps.length - 1;

                      return (
                        <div key={step.label} className="flex items-stretch">
                          <div className="w-[136px] bg-[#fafafa] border border-black/[0.06] rounded-xl p-3 flex flex-col shadow-sm">
                            <div className="w-9 h-9 rounded-full flex items-center justify-center mb-2"
                              style={{ background: group.iconBg }}>
                              <Icon className="w-4 h-4" style={{ color: group.color }} />
                            </div>
                            <p className="text-xl font-bold leading-none mb-1" style={{ color: '#1a1a2e' }}>{step.value}</p>
                            <p className="text-xs font-semibold leading-tight mb-0.5" style={{ color: '#1a1a2e' }}>{step.label}</p>
                            <p className="text-[10px] leading-snug mb-2 flex-1" style={{ color: '#9ca3af' }}>{step.sub}</p>
                            <div className="rounded-lg px-2 py-1.5 mt-auto border border-black/[0.04] bg-white">
                              <p className="text-[9px] font-medium uppercase tracking-wide mb-0.5" style={{ color: '#d1d5db' }}>Source</p>
                              <p className="text-[10px] leading-tight" style={{ color: '#6b7280' }}>{step.source}</p>
                            </div>
                          </div>
                          {!isLastInGroup && (
                            <div className="flex items-center px-1 self-center">
                              <ChevronRight className="w-4 h-4" style={{ color: '#d1d5db' }} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {!isLastGroup && (
                  <div className="flex items-center px-1 self-center mt-[52px]">
                    <ChevronRight className="w-4 h-4" style={{ color: '#cbd5e1' }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}