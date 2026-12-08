import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Users, Search, ListFilter } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import LoadError from "@/components/ds/LoadError";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import BuyerMetricCards from "../components/buyer/BuyerMetricCards";
import BuyerLeadRow from "../components/buyer/BuyerLeadRow";
import BuyerProfilePanel from "../components/buyer/BuyerProfilePanel";
import BuyerViewTabs from "../components/buyer/BuyerViewTabs";
import FamilyGroupSummaryPanel from "../components/buyer/FamilyGroupSummaryPanel";
import { groupBuyerLeadsByFamily } from "@/lib/buyerLeads";
import { useWorkspaceBuyerLeads, useWorkspaceShowcases } from "@/hooks/useWorkspaceData";

const STATUSES = ["All", "New", "Engaged", "Hot", "Converted", "Lost", "Traffic"];
const PROFILES = ["All", "Family-Oriented", "Investment-Focused", "Young Professional", "Retiree", "Unknown"];
const READINESS = ["All", "Browsing", "Evaluating", "Serious", "Ready to Buy"];

function ThFilter({ label, active, children }) {
  return (
    <th className="text-left px-4 py-3 font-medium">
      <div className="flex items-center gap-1">
        <span>{label}</span>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Filter ${label}`}
              className={`p-0.5 rounded hover:bg-secondary/80 transition-colors ${active ? "text-primary" : "text-muted-foreground/50 hover:text-muted-foreground"}`}
            >
              <ListFilter className="w-3 h-3" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-52 p-3 space-y-2">
            {children}
          </PopoverContent>
        </Popover>
      </div>
    </th>
  );
}

function FilterSelect({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={onChange}
      className="w-full px-2 py-1.5 text-xs bg-secondary border border-border rounded-md text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
    >
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}

export function BuyerIntelligenceView({
  leads,
  isLoading = false,
  isDemo = false,
  isError = false,
  onRetry,
  showcases = [],
  workspaceInvites = [],
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("individual");
  const [statusFilter, setStatusFilter] = useState("All");
  const [profileFilter, setProfileFilter] = useState("All");
  const [readinessFilter, setReadinessFilter] = useState("All");
  const [scoreMin, setScoreMin] = useState(0);
  const [selectedLead, setSelectedLead] = useState(null);
  const [selectedFamilyGroup, setSelectedFamilyGroup] = useState(null);

  useEffect(() => {
    const leadId = searchParams.get("lead");
    if (!leadId || isLoading || !leads.length) return;
    const match = leads.find((l) => String(l.id) === String(leadId));
    if (!match) return;
    setSelectedFamilyGroup(null);
    setSelectedLead(match);
    const next = new URLSearchParams(searchParams);
    next.delete("lead");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, leads, isLoading]);

  const handleLeadClick = (row) => {
    const members = row._familyMembers || [];
    const isMultiMemberFamily = viewMode === 'family' && row._isFamilyGroup && members.length > 1;

    if (isMultiMemberFamily) {
      setSelectedFamilyGroup(row);
      setSelectedLead(null);
      return;
    }

    setSelectedFamilyGroup(null);
    setSelectedLead(row._primaryLead || row);
  };

  const registeredLeads = useMemo(
    () => leads.filter((lead) => !lead._trafficOnly),
    [leads],
  );

  const trafficCount = leads.length - registeredLeads.length;

  const displayLeads = useMemo(
    () => (viewMode === "family" ? groupBuyerLeadsByFamily(leads, workspaceInvites) : leads),
    [leads, workspaceInvites, viewMode],
  );

  const filtered = displayLeads.filter((l) => {
    const q = search.toLowerCase();
    const matchSearch = !search ||
      l.lead_name?.toLowerCase().includes(q) ||
      l.email?.toLowerCase().includes(q) ||
      l.property_viewed?.toLowerCase().includes(q) ||
      (l._familyMembers || []).some((member) =>
        member.lead_name?.toLowerCase().includes(q) ||
        member.email?.toLowerCase().includes(q),
      );
    const matchStatus = statusFilter === "All" || l.status === statusFilter;
    const matchProfile = profileFilter === "All" || l.buyer_profile_type === profileFilter;
    const matchReadiness = readinessFilter === "All" || l.purchase_readiness === readinessFilter;
    const matchScore = (l.buyer_intent_score || 0) >= scoreMin;
    return matchSearch && matchStatus && matchProfile && matchReadiness && matchScore;
  })
    // Daisy fix: hottest buyers first, so the list answers "who do I call?" at a glance.
    .sort((a, b) => (b.buyer_intent_score || 0) - (a.buyer_intent_score || 0));

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:space-y-5 sm:px-6 md:px-8 md:py-7">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-[24px] font-bold tracking-tight text-slate-900 sm:text-[28px]">
            <Users className="h-6 w-6 shrink-0 text-slate-900" />
            Buyers
          </h1>
          <p className="mt-1.5 text-[13px] leading-snug text-slate-500 sm:text-[14px]">
            {registeredLeads.length}{" "}
            {viewMode === "family"
              ? (registeredLeads.length === 1 ? "collaborative group" : "collaborative groups")
              : (registeredLeads.length === 1 ? "registered buyer" : "registered buyers")}
            {trafficCount > 0 ? ` · ${trafficCount} ${trafficCount === 1 ? "visitor" : "visitors"} not signed up` : ""}
          </p>
        </div>
        {isDemo && (
          <span className="shrink-0 rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[11px] font-semibold text-slate-600">
            Demo
          </span>
        )}
      </header>

      {isError ? (
        <LoadError title="Couldn't load your buyers" onRetry={onRetry} />
      ) : (
      <>
      <BuyerMetricCards leads={registeredLeads} />

      <div className="overflow-hidden rounded-3xl border border-black/[0.06] bg-white shadow-sm shadow-black/[0.02]">
        <div className="space-y-3 border-b border-black/[0.05] px-3 py-3 sm:px-4 sm:py-4">
          <BuyerViewTabs value={viewMode} onChange={setViewMode} />
          <div className="relative min-w-0">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or home…"
              className="w-full rounded-full border border-black/[0.08] bg-slate-50 py-2.5 pl-10 pr-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </div>
        </div>

        {/* Mobile card list — table is too wide for phones */}
        <div className="space-y-2 p-3 md:hidden">
          {isLoading ? (
            Array(4)
              .fill(0)
              .map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
              ))
          ) : filtered.length === 0 ? (
            <div className="px-4 py-14 text-center">
              <Users className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <p className="text-[15px] font-semibold text-slate-900">No buyers yet</p>
              <p className="mx-auto mt-1.5 max-w-xs text-[13px] leading-snug text-slate-500">
                Buyer interest shows up automatically when someone views your 3D listing.
              </p>
              <Link to="/app/listings" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-slate-900 px-5 text-[13px] font-semibold text-white hover:opacity-90">
                Share a listing
              </Link>
            </div>
          ) : (
            filtered.map((lead) => {
              const primary = lead._primaryLead || lead;
              const name = primary.lead_name || "Buyer";
              const score = primary.buyer_intent_score ?? lead.buyer_intent_score ?? 0;
              const readiness = primary.purchase_readiness || lead.purchase_readiness || "Browsing";
              const property = primary.property_viewed || lead.property_viewed || "—";
              const isGroup = viewMode === "family" && lead._isFamilyGroup;
              return (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => handleLeadClick(lead)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-black/[0.05] bg-slate-50/80 px-3.5 py-3 text-left transition-colors hover:bg-slate-100"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3B9BE8]/10 text-[13px] font-bold text-[#2B7FC4]">
                    {String(name).slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-semibold text-slate-900">
                        {name}
                        {isGroup ? ` · ${lead._familyMembers?.length || 1}` : ""}
                      </span>
                      <span className="shrink-0 text-[14px] font-bold text-slate-900">{score}%</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-slate-500">
                      {readiness} · {property}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="border-b border-[#EAEFF5] bg-[#F8FAFC]">
              <tr className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <ThFilter label="Lead" active={readinessFilter !== "All" || profileFilter !== "All"}>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Readiness</p>
                  <FilterSelect value={readinessFilter} onChange={(e) => setReadinessFilter(e.target.value)} options={READINESS} />
                  <p className="pt-1 text-[10px] font-medium uppercase tracking-wide text-slate-500">Profile</p>
                  <FilterSelect value={profileFilter} onChange={(e) => setProfileFilter(e.target.value)} options={PROFILES} />
                </ThFilter>
                <ThFilter label="Intent Score" active={scoreMin > 0}>
                  <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Min Score</p>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={scoreMin}
                    onChange={(e) => setScoreMin(Number(e.target.value))}
                    className="w-full rounded-md border border-black/[0.08] bg-white px-2 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-300"
                  />
                </ThFilter>
                <th className="px-4 py-3 text-left font-medium">Engagement</th>
                <th className="px-4 py-3 text-left font-medium">AI Insights</th>
                <ThFilter label="Status" active={statusFilter !== "All"}>
                  <FilterSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} options={STATUSES} />
                </ThFilter>
                <th className="px-4 py-3 text-left font-medium">Source</th>
                <th className="px-4 py-3 text-left font-medium">Platform Activity</th>
                <th className="px-4 py-3 text-left font-medium">Last Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEFF5]">
              {isLoading ? (
                Array(8).fill(0).map((_, i) => (
                  <tr key={i}>
                    {Array(8).fill(0).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center">
                    <Users className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                    <p className="text-[15px] font-semibold text-slate-900">No buyers yet</p>
                    <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-snug text-slate-500">
                      Buyer interest shows up automatically when someone views your 3D listing.
                    </p>
                    <Link to="/app/listings" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-slate-900 px-5 text-[13px] font-semibold text-white hover:opacity-90">
                      Share a listing
                    </Link>
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => (
                  <BuyerLeadRow
                    key={lead.id}
                    lead={lead}
                    onClick={handleLeadClick}
                    isFamilyGroup={viewMode === "family" && lead._isFamilyGroup}
                    memberCount={lead._familyMembers?.length || 1}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      </>
      )}

      {/* Buyer profile pop-up */}
      {selectedFamilyGroup && (
        <FamilyGroupSummaryPanel
          familyGroup={selectedFamilyGroup}
          isDemo={isDemo}
          onClose={() => setSelectedFamilyGroup(null)}
        />
      )}

      {selectedLead && (
        <BuyerProfilePanel
          lead={selectedLead}
          allLeads={leads}
          showcasesOverride={showcases}
          isDemo={isDemo}
          onClose={() => setSelectedLead(null)}
        />
      )}
    </div>
  );
}

export default function BuyerIntelligence() {
  const qc = useQueryClient();
  const { data: showcases = [], isError: showcasesError = false, refetch: refetchShowcases } = useWorkspaceShowcases();
  const {
    data: buyerLeads = [],
    invites: workspaceInvites = [],
    isLoading,
    isError: leadsError = false,
    isDemo,
  } = useWorkspaceBuyerLeads();
  // The leads hook has no refetch, so retry by invalidating its query key (page-level, read-only).
  const handleRetry = () => {
    refetchShowcases?.();
    qc.invalidateQueries({ queryKey: ["listing-buyer-activity"] });
  };

  return (
    <BuyerIntelligenceView
      leads={buyerLeads}
      workspaceInvites={workspaceInvites}
      showcases={showcases}
      isLoading={isLoading}
      isDemo={isDemo}
      isError={!isDemo && !isLoading && Boolean(showcasesError || leadsError)}
      onRetry={handleRetry}
    />
  );
}