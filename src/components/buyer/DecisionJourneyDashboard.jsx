import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  Loader2,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';

function SectionCard({ title, subtitle, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-border/60 bg-card overflow-hidden ${className}`}>
      <div className="px-5 py-4 border-b border-border/50 bg-secondary/20">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function StatusBadge({ status }) {
  const styles = status === 'resolved'
    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
    : 'bg-amber-500/10 text-amber-400 border-amber-500/20';
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${styles}`}>
      {status === 'resolved' ? 'Decided' : 'Open'}
    </span>
  );
}

export default function DecisionJourneyDashboard({
  journey,
  loading = false,
  propertyTitle,
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin text-primary mr-2" />
        Building decision journey…
      </div>
    );
  }

  if (!journey) return null;

  const {
    decisionMakers,
    ballHolder,
    unresolvedTopics,
    obstacles,
    decisionsMade,
    allTopics,
    realtorAction,
  } = journey;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Decision journey</p>
            <h3 className="text-lg font-display font-bold text-foreground mt-1">
              {propertyTitle || 'Collaborative workspace'}
            </h3>
            <p className="text-sm text-muted-foreground mt-1">{realtorAction}</p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <SectionCard
          title="Who is the decision-maker?"
          subtitle="Stakeholders ranked by workspace influence and purchase readiness"
        >
          {decisionMakers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No stakeholders identified yet.</p>
          ) : (
            <div className="space-y-3">
              {decisionMakers.map((maker) => (
                <div
                  key={maker.id}
                  className={`rounded-xl border p-4 ${maker.isPrimary ? 'border-primary/30 bg-primary/5' : 'border-border/60 bg-secondary/20'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{maker.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{maker.role}</p>
                    </div>
                    <span className="text-xs font-bold text-primary">{maker.influencePercent}% influence</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3 text-[11px] text-muted-foreground">
                    <span className="px-2 py-1 rounded-full bg-background/80">{maker.readiness}</span>
                    <span className="px-2 py-1 rounded-full bg-background/80">{maker.score}/100 intent</span>
                    <span className="px-2 py-1 rounded-full bg-background/80">{maker.visits} visits</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Who has the ball?"
          subtitle="Current owner of the next move in this buying journey"
        >
          {ballHolder ? (
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
              <div className="flex items-center gap-2 mb-2">
                <CircleDot className="w-4 h-4 text-primary" />
                <p className="text-sm font-semibold text-foreground">{ballHolder.name}</p>
              </div>
              <p className="text-sm text-foreground/90">{ballHolder.summary}</p>
              <p className="text-xs text-muted-foreground mt-2">Reason: {ballHolder.reason}</p>
              {ballHolder.waitingOn && (
                <p className="text-xs text-muted-foreground mt-1">Waiting on: {ballHolder.waitingOn}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No active owner identified.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Unresolved topics"
        subtitle="Discussions still awaiting a final decision"
      >
        {unresolvedTopics.length === 0 ? (
          <p className="text-sm text-muted-foreground">No open topics — group appears caught up.</p>
        ) : (
          <div className="space-y-3">
            {unresolvedTopics.map((topic) => (
              <div key={topic.id} className="rounded-xl border border-border/60 bg-secondary/15 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <StatusBadge status={topic.status} />
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{topic.category}</span>
                    </div>
                    <p className="text-sm font-medium text-foreground">{topic.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">Raised by {topic.raisedBy}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 text-xs text-amber-400">
                      <Clock className="w-3.5 h-3.5" />
                      {topic.daysPending}d pending
                    </div>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-2 mt-3 text-xs">
                  <div className="rounded-lg bg-background/70 px-3 py-2">
                    <p className="text-muted-foreground">Ball with</p>
                    <p className="font-medium text-foreground mt-0.5">{topic.ballHolder || '—'}</p>
                  </div>
                  <div className="rounded-lg bg-background/70 px-3 py-2">
                    <p className="text-muted-foreground">Next to respond</p>
                    <p className="font-medium text-foreground mt-0.5">{topic.nextResponder || '—'}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <div className="grid lg:grid-cols-2 gap-5">
        <SectionCard
          title="Current obstacles"
          subtitle="Disagreements, concerns, and blockers slowing progress"
        >
          {obstacles.length === 0 ? (
            <p className="text-sm text-muted-foreground">No major obstacles detected.</p>
          ) : (
            <div className="space-y-3">
              {obstacles.map((obstacle) => (
                <div key={obstacle.id} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{obstacle.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">{obstacle.description}</p>
                      <p className="text-[10px] text-muted-foreground mt-2">
                        Involves: {obstacle.stakeholders.map((name) => name.split(' ')[0]).join(', ')}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Decisions made"
          subtitle="What the group has already aligned on"
        >
          {decisionsMade.length === 0 ? (
            <p className="text-sm text-muted-foreground">No finalized decisions captured yet.</p>
          ) : (
            <div className="space-y-3">
              {decisionsMade.map((decision) => (
                <div key={decision.id} className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{decision.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">{decision.conclusion}</p>
                      {decision.compromise && (
                        <p className="text-xs text-foreground/80 mt-2">{decision.compromise}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Discussion status"
        subtitle="Every tracked topic with status, ownership, and time pending"
      >
        {allTopics.length === 0 ? (
          <p className="text-sm text-muted-foreground">No workspace discussions logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/50">
                  <th className="py-2 pr-4 font-medium">Topic</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Pending</th>
                  <th className="py-2 pr-4 font-medium">Ball</th>
                  <th className="py-2 font-medium">Next</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {allTopics.map((topic) => (
                  <tr key={topic.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-foreground">{topic.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{topic.raisedBy}</p>
                    </td>
                    <td className="py-3 pr-4"><StatusBadge status={topic.status} /></td>
                    <td className="py-3 pr-4 text-muted-foreground">{topic.daysPending}d</td>
                    <td className="py-3 pr-4 text-muted-foreground">{topic.ballHolder || '—'}</td>
                    <td className="py-3 text-muted-foreground">{topic.nextResponder || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

export function DecisionJourneyMockup() {
  const mock = {
    decisionMakers: [
      { id: '1', name: 'Sarah Thompson', role: 'Primary decision influence', readiness: 'Ready to Buy', score: 87, visits: 8, influencePercent: 54, isPrimary: true },
      { id: '2', name: 'Mike Thompson', role: 'Strong influencer', readiness: 'Evaluating', score: 74, visits: 5, influencePercent: 46, isPrimary: false },
    ],
    ballHolder: {
      name: 'Mike',
      summary: 'Mike should respond to Sarah\'s school-route thread',
      waitingOn: 'Mike',
      reason: 'Latest workspace comment awaiting reply',
    },
    unresolvedTopics: [
      {
        id: '1',
        title: 'Could we fit a larger kitchen island?',
        status: 'open',
        category: 'Discussion',
        raisedBy: 'Sarah Thompson',
        daysPending: 5,
        ballHolder: 'Mike',
        nextResponder: 'Mike',
      },
      {
        id: '2',
        title: 'Traffic on main road',
        status: 'open',
        category: 'Priority',
        raisedBy: 'Sarah Thompson',
        daysPending: 3,
        ballHolder: 'Mike',
        nextResponder: 'Mike or Realtor',
      },
    ],
    obstacles: [
      {
        id: '1',
        title: 'Timeline mismatch',
        description: 'Sarah ready to move; Mike still evaluating trade-offs',
        stakeholders: ['Sarah Thompson', 'Mike Thompson'],
      },
    ],
    decisionsMade: [
      {
        id: '1',
        title: 'Safe school route',
        conclusion: 'Group aligned on school route to Lincoln Elementary',
        compromise: 'Sarah & Mike both validated this in workspace',
      },
      {
        id: '2',
        title: 'Garage space',
        conclusion: 'Mike endorsed garage for two cars plus bikes',
        compromise: null,
      },
    ],
    realtorAction: 'Follow up with Mike on the kitchen island question — pending 5 days',
  };

  mock.allTopics = [
    ...mock.unresolvedTopics,
    ...mock.decisionsMade.map((item) => ({
      ...item,
      status: 'resolved',
      daysPending: 0,
      ballHolder: null,
      nextResponder: null,
      raisedBy: 'Group',
      category: 'Agreement',
    })),
  ];

  return (
    <div className="rounded-3xl overflow-hidden border border-black/5 shadow-xl bg-[#F5F0E8]">
      <div className="px-6 pt-6 pb-4 border-b border-black/5">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-1">Decision Journey · Live</p>
        <p className="font-semibold text-gray-700">Family of 4 — 123 Maple St.</p>
      </div>
      <div className="p-5 space-y-4 text-gray-700">
        <div className="rounded-2xl border border-pink-200 bg-pink-50/80 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-pink-500 mb-1">Realtor action</p>
          <p className="text-sm">{mock.realtorAction}</p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Decision-makers
          </p>
          <div className="space-y-2">
            {mock.decisionMakers.map((maker) => (
              <div key={maker.id} className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2 text-sm">
                <span className="font-medium">{maker.name}</span>
                <span className="text-xs text-gray-500">{maker.influencePercent}% · {maker.readiness}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" /> Open topics
          </p>
          {mock.unresolvedTopics.map((topic) => (
            <div key={topic.id} className="rounded-xl bg-white/70 px-3 py-2 text-sm mb-2">
              <p>{topic.title}</p>
              <p className="text-xs text-gray-500 mt-1">{topic.daysPending}d pending · ball: {topic.ballHolder}</p>
            </div>
          ))}
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> Decided
          </p>
          {mock.decisionsMade.map((item) => (
            <div key={item.id} className="flex items-start gap-2 text-sm mb-1.5">
              <span className="text-green-500 font-bold">✓</span>
              <span>{item.title}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between p-4 rounded-2xl border border-pink-200 bg-pink-50/50">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-pink-500 mb-1">Who has the ball</p>
            <p className="text-lg font-bold text-gray-800">{mock.ballHolder.name}</p>
          </div>
          <div className="px-4 py-2 rounded-full text-white text-sm font-bold bg-pink-500">Action needed</div>
        </div>
      </div>
    </div>
  );
}
