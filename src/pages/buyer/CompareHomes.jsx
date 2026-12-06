import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Scale,
  X,
  UserPlus,
  Sparkles,
  ArrowRight,
  Box,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { toast } from '@/components/ui/use-toast';
import { trackHeatmapEvent } from '@/features/heatmap';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';
import { buyerViewPath } from '@/lib/buyerViewNavigation';
import {
  buildCompareInsights,
  buildComparisonRows,
  entryByShowcaseId,
  loadCompareSlots,
  saveCompareSlots,
} from '@/lib/compareHomes';

function SectionCard({ title, subtitle, children, id }) {
  return (
    <section id={id} className="rounded-2xl border border-border/60 bg-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border/60 bg-secondary/20">
        <h2 className="font-display text-base font-bold text-foreground">{title}</h2>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function CompareHomeSlot({
  slot,
  label,
  entry,
  entries,
  onSelect,
  onRemove,
  excludeIds = [],
}) {
  const showcase = entry?.showcase;
  const lead = entry?.lead;
  const workspacePath = showcase?.share_token
    ? buyerViewPath(showcase.share_token, { from: 'compare' })
    : null;
  const excluded = new Set(excludeIds.filter(Boolean));

  if (!showcase) {
    return (
      <div className="flex-1 min-w-0 rounded-2xl border border-dashed border-border/80 bg-secondary/10 p-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">{label}</p>
        <label className="block">
          <span className="sr-only">Select a saved home for {label}</span>
          <div className="relative">
            <select
              value=""
              onChange={(e) => onSelect(e.target.value || null)}
              className="w-full appearance-none rounded-xl border border-border/60 bg-card px-3 py-2.5 pr-9 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">Choose from saved homes…</option>
              {entries
                .filter((item) => item.showcase?.id && !excluded.has(item.showcase.id))
                .map((item) => (
                  <option key={item.showcase.id} value={item.showcase.id}>
                    {item.showcase.title || item.lead?.property_viewed}
                  </option>
                ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>
        </label>
        <p className="text-[11px] text-muted-foreground mt-3">Pick a saved home (max 3 total).</p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-0 rounded-2xl border border-border/60 bg-card overflow-hidden shadow-sm">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/40 bg-secondary/20">
        <span className="text-[10px] font-bold uppercase tracking-wider text-primary">{label}</span>
        <div className="flex items-center gap-1">
          {workspacePath && (
            <Link
              to={workspacePath}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
              title="Open Buyer View"
            >
              <Box className="w-3.5 h-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={onRemove}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            aria-label={`Remove ${label}`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="relative h-28 bg-secondary">
        {showcase.thumbnail_url ? (
          <img src={showcase.thumbnail_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#F6F1EA]">
            <HapstrLogo height={28} variant="ink" />
          </div>
        )}
        {(lead?.purchase_readiness || showcase.status) && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/55 text-white backdrop-blur-sm">
            {lead?.purchase_readiness || showcase.status}
          </span>
        )}
      </div>

      <div className="p-3 space-y-2">
        <p className="text-sm font-semibold text-foreground line-clamp-2">{showcase.title}</p>
        {showcase.address && (
          <p className="text-[11px] text-muted-foreground line-clamp-2">{showcase.address}</p>
        )}
        {showcase.price && (
          <p className="text-sm font-bold text-primary">{showcase.price}</p>
        )}
        <label className="block pt-1">
          <span className="sr-only">Change {label}</span>
          <select
            value={showcase.id}
            onChange={(e) => onSelect(e.target.value || null)}
            className="w-full appearance-none rounded-lg border border-border/50 bg-secondary/30 px-2.5 py-1.5 pr-8 text-[11px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {entries
              .filter((item) => item.showcase?.id && (!excluded.has(item.showcase.id) || item.showcase.id === showcase.id))
              .map((item) => (
                <option key={item.showcase.id} value={item.showcase.id}>
                  Switch to: {item.showcase.title || item.lead?.property_viewed}
                </option>
              ))}
          </select>
        </label>
      </div>
    </div>
  );
}

function InviteRealtorCard({ user }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(
    'Hi — I am comparing homes in my workspace. Could you share another listing to my buyer dashboard for side-by-side review?',
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!email.trim()) return;
    const key = `hapstr-compare-invite-${user?.email || 'guest'}`;
    try {
      const prev = JSON.parse(localStorage.getItem(key) || '[]');
      prev.push({ email: email.trim(), message: message.trim(), at: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(prev.slice(-10)));
    } catch {
      // ignore
    }
    toast({
      title: 'Invite sent',
      description: 'Your realtor can upload a listing to your dashboard for comparison.',
    });
    setOpen(false);
    setEmail('');
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/30 bg-primary/5 px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/10 transition-colors"
      >
        <UserPlus className="w-4 h-4" />
        Invite realtor to share another property
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-border/60 bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <UserPlus className="w-4 h-4 text-primary" />
        <p className="text-sm font-semibold text-foreground">Invite your realtor</p>
      </div>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Realtor email"
        required
        className="w-full rounded-xl border border-border/60 bg-secondary/20 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
      />
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={3}
        className="w-full rounded-xl border border-border/60 bg-secondary/20 px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-primary/40"
      />
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
          Cancel
        </button>
        <button type="submit" className="px-4 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90">
          Send invite
        </button>
      </div>
    </form>
  );
}

function DifferenceTable({ rows }) {
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-border/60">
            <th className="text-left py-2.5 pr-3 text-xs font-semibold text-muted-foreground w-[34%]">Detail</th>
            <th className="text-left py-2.5 px-3 text-xs font-semibold text-primary w-[33%]">Home A</th>
            <th className="text-left py-2.5 pl-3 text-xs font-semibold text-primary w-[33%]">Home B</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.label}
              className={`border-b border-border/40 last:border-0 ${row.differs ? 'bg-primary/[0.03]' : ''}`}
            >
              <td className="py-3 pr-3 text-xs font-medium text-muted-foreground align-top">{row.label}</td>
              <td className={`py-3 px-3 align-top ${row.differs ? 'font-semibold text-foreground' : 'text-foreground'}`}>
                {row.valueA}
              </td>
              <td className={`py-3 pl-3 align-top ${row.differs ? 'font-semibold text-foreground' : 'text-foreground'}`}>
                {row.valueB}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProsColumn({ title, items }) {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/10 p-4 h-full">
      <p className="text-sm font-bold text-foreground mb-3">{title}</p>
      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Pros</p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-xs text-foreground leading-relaxed">
            <span className="text-primary mt-1">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TradeoffColumn({ label, title, items }) {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/10 p-4 h-full">
      <p className="text-xs font-semibold text-muted-foreground mb-1">{label}</p>
      <p className="text-sm font-medium text-foreground mb-3 line-clamp-2">{title}</p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
            <span className="text-amber-500/80 mt-0.5">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CompareHomes() {
  const { user, entries, isLoading } = useBuyerSharedProperties();
  const [slots, setSlots] = useState({ homeAId: null, homeBId: null, homeCId: null });

  useEffect(() => {
    if (!user) return;
    const saved = loadCompareSlots(user);
    if (saved.homeAId || saved.homeBId || saved.homeCId) {
      setSlots({
        homeAId: saved.homeAId || null,
        homeBId: saved.homeBId || null,
        homeCId: saved.homeCId || null,
      });
      return;
    }
    const ids = entries.map((e) => e.showcase?.id).filter(Boolean);
    if (ids.length >= 3) {
      setSlots({ homeAId: ids[0], homeBId: ids[1], homeCId: ids[2] });
    } else if (ids.length >= 2) {
      setSlots({ homeAId: ids[0], homeBId: ids[1], homeCId: null });
    } else if (ids.length === 1) {
      setSlots({ homeAId: ids[0], homeBId: null, homeCId: null });
    }
  }, [user, entries]);

  useEffect(() => {
    if (!user) return;
    saveCompareSlots(user, slots);
  }, [user, slots]);

  const homeA = entryByShowcaseId(entries, slots.homeAId);
  const homeB = entryByShowcaseId(entries, slots.homeBId);
  const homeC = entryByShowcaseId(entries, slots.homeCId);
  const bothSelected = Boolean(homeA?.showcase && homeB?.showcase);
  const selectedCount = [homeA, homeB, homeC].filter((h) => h?.showcase).length;

  useEffect(() => {
    if (!bothSelected) return;
    trackHeatmapEvent({ event_type: 'listing_compare', user_id: user?.email, listing_id: homeA.showcase.id, realtor_id: homeA.showcase.created_by_id });
    trackHeatmapEvent({ event_type: 'listing_compare', user_id: user?.email, listing_id: homeB.showcase.id, realtor_id: homeB.showcase.created_by_id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bothSelected, slots.homeAId, slots.homeBId]);

  const { data: commentsA = [] } = useQuery({
    queryKey: ['compare-comments-a', slots.homeAId],
    queryFn: async () => {
      const { comments } = await listClassicWorkspaceComments({ showcase_id: slots.homeAId, limit: 100 });
      return comments;
    },
    enabled: !!slots.homeAId,
  });

  const { data: commentsB = [] } = useQuery({
    queryKey: ['compare-comments-b', slots.homeBId],
    queryFn: async () => {
      const { comments } = await listClassicWorkspaceComments({ showcase_id: slots.homeBId, limit: 100 });
      return comments;
    },
    enabled: !!slots.homeBId,
  });

  const rows = useMemo(
    () => (bothSelected ? buildComparisonRows(homeA, homeB) : []),
    [bothSelected, homeA, homeB],
  );

  const insights = useMemo(
    () => (bothSelected ? buildCompareInsights({ homeA, homeB, commentsA, commentsB, user }) : null),
    [bothSelected, homeA, homeB, commentsA, commentsB, user],
  );

  const setSlot = (slot, showcaseId) => {
    setSlots((prev) => ({ ...prev, [slot]: showcaseId }));
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b border-border/60 shrink-0">
        <div className="max-w-6xl mx-auto px-4 py-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-primary" />
                <h1 className="font-display text-xl font-bold text-foreground">Compare homes</h1>
              </div>
              <p className="text-xs text-muted-foreground mt-1 max-w-xl">
                Up to 3 homes. AI uses browsing, questions, and tour notes/photos to suggest the best fit. Check costs here too.
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground mt-1">
                {selectedCount}/3 selected
              </p>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row items-stretch gap-3 lg:gap-4">
            <CompareHomeSlot
              slot="homeAId"
              label="Home A"
              entry={homeA}
              entries={entries}
              excludeIds={[slots.homeBId, slots.homeCId]}
              onSelect={(id) => setSlot('homeAId', id)}
              onRemove={() => setSlot('homeAId', null)}
            />
            <div className="flex items-center justify-center shrink-0 py-1 lg:py-0">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary text-xs font-black border border-primary/20">
                VS
              </span>
            </div>
            <CompareHomeSlot
              slot="homeBId"
              label="Home B"
              entry={homeB}
              entries={entries}
              excludeIds={[slots.homeAId, slots.homeCId]}
              onSelect={(id) => setSlot('homeBId', id)}
              onRemove={() => setSlot('homeBId', null)}
            />
            <div className="flex items-center justify-center shrink-0 py-1 lg:py-0">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary text-xs font-black border border-primary/20">
                VS
              </span>
            </div>
            <CompareHomeSlot
              slot="homeCId"
              label="Home C"
              entry={homeC}
              entries={entries}
              excludeIds={[slots.homeAId, slots.homeBId]}
              onSelect={(id) => setSlot('homeCId', id)}
              onRemove={() => setSlot('homeCId', null)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/my-properties/affordability"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-secondary/40"
            >
              Check costs
            </Link>
            <Link
              to="/my-properties/offer"
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Generate offer
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <InviteRealtorCard user={user} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="max-w-6xl mx-auto px-4 py-6 space-y-6 pb-10">
          {!bothSelected ? (
            <div className="rounded-2xl border border-border/60 bg-card p-10 text-center">
              <Scale className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-sm text-muted-foreground">Select at least two homes (max three) to start comparing.</p>
              <Link
                to="/my-properties"
                className="inline-flex items-center gap-1.5 mt-4 text-sm font-semibold text-primary hover:underline"
              >
                Browse My Property
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <>
              <SectionCard
                id="differences"
                title="1. What is different?"
                subtitle="Side-by-side facts from your workspaces and listing data."
              >
                <DifferenceTable rows={rows} />
              </SectionCard>

              <SectionCard
                id="prefer"
                title="2. Why do we prefer one?"
                subtitle="AI uses browsing, questions asked, and tour videos/notes/photos to suggest the best fit."
              >
                {homeC?.showcase ? (
                  <p className="mb-3 rounded-xl border border-border/60 bg-secondary/20 px-3 py-2 text-xs text-muted-foreground">
                    Home C ({homeC.showcase.title || 'Third home'}) is in your shortlist. Side-by-side detail below focuses on A vs B for now; full 3-way AI ranking comes next.
                  </p>
                ) : null}
                <div className="grid md:grid-cols-2 gap-4">
                  <ProsColumn title={insights.homeA.title} items={insights.homeA.pros} />
                  <ProsColumn title={insights.homeB.title} items={insights.homeB.pros} />
                </div>
              </SectionCard>

              <SectionCard
                id="tradeoffs"
                title="3. What are we giving up?"
                subtitle="Trade-offs to acknowledge before you choose — reflective, not negative."
              >
                <div className="grid md:grid-cols-2 gap-4">
                  <TradeoffColumn
                    label="If you choose Home A"
                    title={insights.homeA.title}
                    items={insights.homeA.tradeoffs}
                  />
                  <TradeoffColumn
                    label="If you choose Home B"
                    title={insights.homeB.title}
                    items={insights.homeB.tradeoffs}
                  />
                </div>
              </SectionCard>

              <SectionCard
                id="readiness"
                title="4. Are we ready to make an offer?"
                subtitle="Decision readiness based on workspace activity, concerns, and open questions."
              >
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                        Decision readiness
                      </p>
                      <div className="h-3 rounded-full bg-secondary overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all duration-500"
                          style={{ width: `${insights.readiness.percent}%` }}
                        />
                      </div>
                    </div>
                    <p className="text-3xl font-bold text-primary tabular-nums shrink-0">
                      {insights.readiness.percent}%
                    </p>
                  </div>

                  {insights.readiness.readyForOffer && (
                    <div className="flex items-start gap-2 rounded-xl bg-primary/10 border border-primary/20 px-4 py-3">
                      <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <p className="text-sm font-semibold text-foreground">
                        You&apos;re ready to discuss an offer with your realtor.
                      </p>
                    </div>
                  )}

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                        Remaining unanswered questions
                      </p>
                      <ul className="space-y-1.5">
                        {insights.readiness.questions.map((q) => (
                          <li key={q} className="text-xs text-foreground flex items-start gap-2">
                            <span className="text-muted-foreground">?</span>
                            {q}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                        Suggested next actions
                      </p>
                      <ul className="space-y-1.5">
                        {insights.readiness.actions.map((a) => (
                          <li key={a} className="text-xs text-foreground flex items-start gap-2">
                            <ArrowRight className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                            {a}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </SectionCard>
            </>
          )}
        </div>
      </div>
    </div>
  );
}