import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  Loader2,
  Sparkles,
  Users,
} from 'lucide-react';

const ROTATION_MS = 4500;
const SEGMENT_DEG = 360 / 5;

const STEP_META = [
  {
    id: 'decision-makers',
    step: 1,
    title: 'Who is the decision-maker?',
    description: 'Stakeholders ranked by workspace influence and purchase readiness.',
    accent: '#a855f7',
  },
  {
    id: 'unresolved',
    step: 2,
    title: 'What topics remain unresolved?',
    description: 'Open discussions with days pending, who raised them, and who should respond next.',
    accent: '#f59e0b',
  },
  {
    id: 'obstacles',
    step: 3,
    title: 'What are the current obstacles?',
    description: 'Disagreements, concerns, and blockers slowing the purchase forward.',
    accent: '#f97316',
  },
  {
    id: 'decisions',
    step: 4,
    title: 'What decisions have been made?',
    description: 'Agreements the group has already aligned on in the workspace.',
    accent: '#10b981',
  },
  {
    id: 'action',
    step: 5,
    title: 'Who has the ball?',
    description: 'The current owner of the next move — plus your suggested realtor action.',
    accent: '#1A1A2E',
  },
];

function JourneyWheel({ activeIndex, onSelect, onHoverChange }) {
  const rotation = -activeIndex * SEGMENT_DEG;
  const active = STEP_META[activeIndex];

  return (
    <div
      className="relative w-[200px] h-[200px] sm:w-[240px] sm:h-[240px] mx-auto shrink-0"
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
    >
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 z-10 w-0 h-0"
        style={{
          borderLeft: '9px solid transparent',
          borderRight: '9px solid transparent',
          borderBottom: `13px solid ${active.accent}`,
        }}
        aria-hidden
      />

      <div
        className="absolute inset-3 rounded-full border border-border/60 bg-secondary/30 shadow-inner"
        style={{
          transition: 'transform 0.9s cubic-bezier(0.34, 1.2, 0.64, 1)',
          transform: `rotate(${rotation}deg)`,
        }}
      >
        {STEP_META.map((step, index) => {
          const angle = index * SEGMENT_DEG;
          const isActive = index === activeIndex;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelect(index)}
              className="absolute left-1/2 top-1/2 -ml-6 -mt-6 w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              style={{
                transform: `rotate(${angle}deg) translateY(-84px) rotate(${-angle}deg) scale(${isActive ? 1.12 : 1})`,
                background: isActive ? step.accent : 'hsl(var(--card))',
                color: isActive ? 'white' : 'hsl(var(--muted-foreground))',
                boxShadow: isActive ? `0 8px 24px ${step.accent}55` : '0 2px 8px rgba(0,0,0,0.2)',
                border: isActive ? 'none' : '1px solid hsl(var(--border))',
              }}
              aria-label={`Step ${step.step}: ${step.title}`}
              aria-current={isActive ? 'step' : undefined}
            >
              {step.step}
            </button>
          );
        })}

        {STEP_META.map((_, index) => (
          <div
            key={`seg-${index}`}
            className="absolute left-1/2 top-1/2 origin-bottom w-px h-[84px] bg-border/40"
            style={{ transform: `rotate(${index * SEGMENT_DEG + SEGMENT_DEG / 2}deg)` }}
            aria-hidden
          />
        ))}
      </div>

      <div
        className="absolute inset-[68px] sm:inset-[76px] rounded-full flex items-center justify-center border border-border/50 bg-card shadow-sm"
        aria-hidden
      >
        <div
          className="w-9 h-9 rounded-full"
          style={{ background: `radial-gradient(circle, ${active.accent}44 0%, transparent 70%)` }}
        />
      </div>
    </div>
  );
}

function EmptyState({ message }) {
  return <p className="text-sm text-muted-foreground py-4">{message}</p>;
}

function DecisionMakersSlide({ makers }) {
  if (!makers.length) return <EmptyState message="No stakeholders identified yet." />;
  return (
    <div className="space-y-3">
      {makers.map((maker) => (
        <div
          key={maker.id}
          className={`rounded-xl border p-4 ${maker.isPrimary ? 'border-primary/30 bg-primary/5' : 'border-border/60 bg-secondary/20'}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center">
                <Users className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{maker.name}</p>
                <p className="text-xs text-muted-foreground">{maker.role}</p>
              </div>
            </div>
            <span className="text-xs font-bold text-primary">{maker.influencePercent}% influence</span>
          </div>
          <div className="h-1.5 rounded-full bg-secondary mt-3 overflow-hidden">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${maker.influencePercent}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2 mt-3 text-[11px] text-muted-foreground">
            <span className="px-2 py-1 rounded-full bg-background/80">{maker.readiness}</span>
            <span className="px-2 py-1 rounded-full bg-background/80">{maker.score}/100 intent</span>
            <span className="px-2 py-1 rounded-full bg-background/80">{maker.visits} visits</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function UnresolvedSlide({ topics }) {
  if (!topics.length) return <EmptyState message="No open topics — group appears caught up." />;
  return (
    <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
      {topics.map((topic) => (
        <div key={topic.id} className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-foreground">{topic.title}</p>
            <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
              <Clock className="w-3.5 h-3.5" />
              {topic.daysPending}d
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">Raised by {topic.raisedBy}</p>
          <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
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
  );
}

function ObstaclesSlide({ obstacles }) {
  if (!obstacles.length) return <EmptyState message="No major obstacles detected." />;
  return (
    <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
      {obstacles.map((obstacle) => (
        <div key={obstacle.id} className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-4">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-foreground">{obstacle.title}</p>
              <p className="text-xs text-muted-foreground mt-1">{obstacle.description}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function DecisionsSlide({ decisions }) {
  if (!decisions.length) return <EmptyState message="No finalized decisions captured yet." />;
  return (
    <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
      {decisions.map((decision) => (
        <div key={decision.id} className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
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
  );
}

function BallHolderSlide({ ballHolder, realtorAction }) {
  if (!ballHolder) return <EmptyState message="No active owner identified." />;
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-primary/25 bg-primary/5 p-5 text-center">
        <CircleDot className="w-7 h-7 text-primary mx-auto mb-2" />
        <p className="text-2xl font-bold text-foreground">{ballHolder.name}</p>
        <p className="text-sm text-muted-foreground mt-2">{ballHolder.summary}</p>
        <p className="text-xs text-muted-foreground mt-2">Reason: {ballHolder.reason}</p>
        {ballHolder.waitingOn && (
          <p className="text-xs text-muted-foreground mt-1">Waiting on: {ballHolder.waitingOn}</p>
        )}
      </div>
      {realtorAction && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Suggested realtor move</p>
          <p className="text-sm text-foreground">{realtorAction}</p>
        </div>
      )}
    </div>
  );
}

function buildStepQuote(stepId, journey) {
  const primary = journey.decisionMakers[0];
  const secondary = journey.decisionMakers[1];
  const topTopic = journey.unresolvedTopics[0];

  switch (stepId) {
    case 'decision-makers':
      if (primary && secondary) {
        return `${primary.name.split(' ')[0]} leads at ${primary.influencePercent}% influence (${primary.readiness.toLowerCase()}). ${secondary.name.split(' ')[0]} is ${secondary.readiness.toLowerCase()} — alignment is critical.`;
      }
      return primary
        ? `${primary.name} is the primary decision influence at ${primary.influencePercent}%.`
        : null;
    case 'unresolved':
      return topTopic
        ? `"${topTopic.title}" has been open ${topTopic.daysPending} day${topTopic.daysPending === 1 ? '' : 's'} — ball is with ${topTopic.ballHolder}.`
        : 'All tracked topics are resolved or no discussions logged yet.';
    case 'obstacles':
      return journey.obstacles[0]
        ? `${journey.obstacles[0].title}: ${journey.obstacles[0].description}`
        : 'No blockers detected between stakeholders right now.';
    case 'decisions':
      return journey.decisionsMade[0]
        ? `Group aligned on "${journey.decisionsMade[0].title}".`
        : 'Capture agreements in workspace to build decision history.';
    case 'action':
      return journey.realtorAction || null;
    default:
      return null;
  }
}

export default function DecisionJourneyRoulettePanel({
  journey,
  loading = false,
  propertyTitle,
  compact = false,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const advance = useCallback(() => {
    setActiveIndex((current) => (current + 1) % STEP_META.length);
  }, []);

  useEffect(() => {
    if (isHovered || loading) return undefined;
    const timer = window.setInterval(advance, ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [isHovered, advance, loading]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) setIsHovered(true);
  }, []);

  const active = STEP_META[activeIndex];
  const quote = useMemo(
    () => (journey ? buildStepQuote(active.id, journey) : null),
    [active.id, journey],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin text-primary mr-2" />
        Building decision journey…
      </div>
    );
  }

  if (!journey) return null;

  const slideContent = (() => {
    switch (active.id) {
      case 'decision-makers':
        return <DecisionMakersSlide makers={journey.decisionMakers} />;
      case 'unresolved':
        return <UnresolvedSlide topics={journey.unresolvedTopics} />;
      case 'obstacles':
        return <ObstaclesSlide obstacles={journey.obstacles} />;
      case 'decisions':
        return <DecisionsSlide decisions={journey.decisionsMade} />;
      case 'action':
        return <BallHolderSlide ballHolder={journey.ballHolder} realtorAction={journey.realtorAction} />;
      default:
        return null;
    }
  })();

  return (
    <div className="space-y-5">
      {!compact && (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Decision journey</p>
              <h3 className="text-lg font-display font-bold text-foreground mt-1 truncate">
                {propertyTitle || 'Collaborative workspace'}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{journey.realtorAction}</p>
            </div>
          </div>
        </div>
      )}

      <div
        className={`overflow-hidden ${compact ? '' : 'rounded-2xl border border-border/60 bg-card'}`}
        role="region"
        aria-roledescription="carousel"
        aria-label="Decision journey steps"
      >
        <div className="px-5 py-3 border-b border-border/50 bg-secondary/20 flex items-center justify-between gap-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: active.accent }}>
            Step {active.step} of 5
          </p>
          <div className="flex gap-1">
            {STEP_META.map((step, index) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                className="w-2 h-2 rounded-full transition-all"
                style={{
                  background: index === activeIndex ? step.accent : 'hsl(var(--muted-foreground) / 0.3)',
                  transform: index === activeIndex ? 'scale(1.2)' : 'scale(1)',
                }}
                aria-label={`Go to step ${step.step}`}
              />
            ))}
          </div>
        </div>

        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[auto_minmax(0,1fr)] items-start">
          <JourneyWheel
            activeIndex={activeIndex}
            onSelect={setActiveIndex}
            onHoverChange={setIsHovered}
          />

          <div key={active.id} className="space-y-4 min-w-0 animate-in fade-in duration-400">
            <div>
              <h4 className="text-xl font-display font-bold text-foreground leading-tight">
                {active.title}
              </h4>
              <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{active.description}</p>
              {quote && (
                <blockquote
                  className="mt-3 pl-3 border-l-2 text-sm italic text-foreground/80 py-2 pr-3 rounded-r-lg bg-secondary/30"
                  style={{ borderLeftColor: active.accent }}
                >
                  {quote}
                </blockquote>
              )}
            </div>

            {slideContent}

            <div className="flex flex-wrap gap-2 pt-1">
              {STEP_META.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all"
                  style={{
                    background: index === activeIndex ? `${step.accent}22` : 'hsl(var(--secondary))',
                    color: index === activeIndex ? step.accent : 'hsl(var(--muted-foreground))',
                    border: index === activeIndex ? `1px solid ${step.accent}44` : '1px solid transparent',
                  }}
                >
                  {step.step}. {step.title.split(' ').slice(0, 3).join(' ')}…
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
