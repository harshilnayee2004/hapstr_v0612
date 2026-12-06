import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Brain,
  Flag,
  Lightbulb,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAdminDashboardMode, useAdminProductIntelligence } from '@/features/admin/hooks/useAdminData';
import { AdminPageHeader, AdminSkeletonCards } from '@/features/admin/components/AdminPrimitives';


const STATUS_LABEL = {
  fast_growing: { label: 'Fast growing', className: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]' },
  declining: { label: 'Declining', className: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]' },
  underused: { label: 'Underused', className: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]' },
  never_revisited: { label: 'Never revisited', className: 'bg-orange-500/15 text-orange-400 border-orange-500/25' },
  stable: { label: 'Stable', className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]' },
};

const JOURNEY_TYPE = {
  highest_converting: { label: 'Highest converting', tone: 'text-[#15803D]' },
  highest_abandonment: { label: 'Highest abandonment', tone: 'text-[#B91C1C]' },
  common_path: { label: 'Most common path', tone: 'text-[#1D4ED8]' },
};

function Section({ title, subtitle, icon: Icon, children, className = '' }) {
  return (
    <section className={`adm-reveal rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6 ${className}`}>
      <div className="flex items-start gap-3 mb-4">
        {Icon ? (
          <div className="h-8 w-8 rounded-[8px] bg-ds-surface-2 text-ds-text-1 flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" aria-hidden />
          </div>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold leading-6 text-ds-text-1">{title}</h2>
          {subtitle ? <p className="text-[12px] text-ds-text-2 mt-0.5">{subtitle}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function InsightQuote({ children }) {
  return (
    <blockquote className="rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-3 text-[14px] text-foreground leading-relaxed">
      <span className="text-primary font-semibold mr-1.5">AI</span>
      {children}
    </blockquote>
  );
}

function JourneyFlow({ steps }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {steps.map((step, i) => (
        <div key={`${step}-${i}`} className="flex items-center gap-1.5">
          <span className="inline-flex items-center rounded-md border border-border/50 bg-secondary/40 px-2 py-1 text-[12px] font-medium text-foreground">
            {step}
          </span>
          {i < steps.length - 1 ? <ArrowRight className="w-3 h-3 text-muted-foreground shrink-0" /> : null}
        </div>
      ))}
    </div>
  );
}

function TrendBadge({ value }) {
  if (value > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[#15803D] text-[12px] font-semibold tabular-nums">
        <ArrowUpRight className="w-3.5 h-3.5" />
        {value}%
      </span>
    );
  }
  if (value < 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[#B91C1C] text-[12px] font-semibold tabular-nums">
        <ArrowDownRight className="w-3.5 h-3.5" />
        {Math.abs(value)}%
      </span>
    );
  }
  return <span className="text-[12px] text-muted-foreground tabular-nums">0%</span>;
}

function HealthRing({ score, flagged }) {
  const color = score >= 75 ? '#34d399' : score >= 50 ? '#38bdf8' : '#f87171';
  const r = 28;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, score)) / 100) * c;
  return (
    <div className="relative w-16 h-16 shrink-0">
      <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="hsl(215,30%,18%)" strokeWidth="6" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-[14px] font-bold tabular-nums ${flagged ? 'text-[#B91C1C]' : 'text-foreground'}`}>{score}</span>
      </div>
    </div>
  );
}

function EmptyHint({ children }) {
  return <p className="text-[14px] text-muted-foreground py-6 text-center">{children}</p>;
}

export default function AdminProductIntelligencePage() {
  const { data, isLoading } = useAdminProductIntelligence();
  const { isProduction } = useAdminDashboardMode();

  const liveMeta = data?.meta;
  const description = liveMeta?.live && (liveMeta.buyers > 0 || liveMeta.listings > 0)
    ? `Live briefing from ${liveMeta.listings} listings · ${liveMeta.buyers} buyers · ${liveMeta.realtors} registered listing owners.`
    : 'Insights populate as recorded buyer activity and collaboration events become available.';

  if (isLoading || !data) {
    return (
      <div>
        <AdminPageHeader title="AI Product Intelligence" description={description} />
        <AdminSkeletonCards count={6} />
      </div>
    );
  }

  const healthChart = (data.featureHealth || []).map((f) => ({
    name: f.label.replace('Property ', '').replace(' Discussion', ''),
    score: f.score,
    flagged: f.flagged,
  }));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="AI Product Intelligence"
        description={description}
        /* Daisy: removed the 'Executive assistant' label (looked like a button) and the 'Live data' pill (the header already shows Live). */
      />

      {/* 9. Founder Daily Report — top for executive scan */}
      <Section
        title="Founder Daily Report"
        subtitle={data.founderReport?.date ? `For ${data.founderReport.date}` : 'Executive summary'}
        icon={Flag}
      >
        <div className="grid md:grid-cols-3 gap-4">
          <div className="rounded-[12px] border border-[#BBF7D0] bg-[#F0FDF4] p-4">
            <p className="text-[12px] uppercase tracking-[0.04em] font-semibold text-[#15803D] mb-2">Wins</p>
            <ul className="space-y-2">
              {(data.founderReport?.wins || []).map((w) => (
                <li key={w} className="text-[14px] text-foreground leading-snug flex gap-2">
                  <TrendingUp className="w-3.5 h-3.5 text-[#15803D] shrink-0 mt-0.5" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] p-4">
            <p className="text-[12px] uppercase tracking-[0.04em] font-semibold text-[#B91C1C] mb-2">Risks</p>
            <ul className="space-y-2">
              {(data.founderReport?.risks || []).map((r) => (
                <li key={r} className="text-[14px] text-foreground leading-snug flex gap-2">
                  <TrendingDown className="w-3.5 h-3.5 text-[#B91C1C] shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[12px] border border-ds-border bg-[#F8FAFC] p-4">
            <p className="text-[12px] uppercase tracking-[0.04em] font-semibold text-primary mb-2">Top 3 recommendations</p>
            <ol className="space-y-2.5">
              {(data.founderReport?.topRecommendations || []).map((rec, i) => (
                <li key={rec.id} className="text-[14px] leading-snug">
                  <span className="text-primary font-bold mr-1.5">{i + 1}.</span>
                  <span className="text-foreground">{rec.title}</span>
                  <span className="block text-[12px] text-muted-foreground mt-0.5">Impact {rec.impact}/100 · {rec.action}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      {/* 1. Daily AI Summary */}
      <Section title={data.dailySummary?.title || "Today's Product Summary"} subtitle="Natural-language daily briefing" icon={Sparkles}>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-4">
          {(data.dailySummary?.bullets || []).filter((b) => {
            // Daisy: hide summary bullets that only repeat a Founder report win/risk (same fact shown twice).
            const said = [...(data.founderReport?.wins || []), ...(data.founderReport?.risks || [])].map((x) => String(x).toLowerCase());
            return !said.some((x) => x.includes(String(b).toLowerCase()));
          }).map((b) => (
            <li key={b} className="rounded-lg border border-border/40 bg-secondary/25 px-3 py-2 text-[14px] text-foreground">
              {b}
            </li>
          ))}
        </ul>
        <div className="space-y-2">
          <p className="text-[12px] uppercase tracking-[0.04em] font-semibold text-muted-foreground">AI observations</p>
          {(data.dailySummary?.observations || []).map((o) => (
            <InsightQuote key={o}>{o}</InsightQuote>
          ))}
        </div>
      </Section>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* 7. Feature Health Score */}
        <Section title="Feature Health Score" subtitle="0–100 · flagged below 50" icon={Brain}>
          <div className="h-48 mb-4">
            {healthChart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={healthChart} layout="vertical" margin={{ left: 8, right: 8, top: 4, bottom: 4 }}>
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#475569', fontSize: 12 }} />
                  <YAxis type="category" dataKey="name" width={88} tick={{ fill: '#475569', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8 }}
                    formatter={(v) => [`${v}`, 'Health']}
                  />
                  <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                    {healthChart.map((entry) => (
                      <Cell key={entry.name} fill={entry.flagged ? '#B91C1C' : entry.score >= 75 ? '#15803D' : '#475569'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyHint>No health scores yet.</EmptyHint>
            )}
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {(data.featureHealth || []).map((f) => (
              <div
                key={f.id}
                className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                  f.flagged ? 'border-red-500/30 bg-red-500/5' : 'border-border/40 bg-secondary/20'
                }`}
              >
                <HealthRing score={f.score} flagged={f.flagged} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[14px] font-semibold truncate">{f.label}</p>
                    {f.flagged ? (
                      <span className="text-[12px] font-bold uppercase tracking-wide text-[#B91C1C]">Flagged</span>
                    ) : null}
                  </div>
                  <p className="text-[12px] text-muted-foreground mt-0.5">
                    Adoption {f.drivers?.adoption} · Retention {f.drivers?.retention} · Completion {f.drivers?.completion}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* 8. AI Recommendations */}
        <Section title="AI Recommendations" subtitle="Ranked by expected impact" icon={Lightbulb}>
          <div className="space-y-3">
            {(data.recommendations || []).map((rec, i) => (
              <div key={rec.id} className="rounded-lg border border-border/50 bg-secondary/20 p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-primary uppercase tracking-wider mb-1">#{i + 1} · Impact {rec.impact}</p>
                    <p className="text-[14px] font-semibold text-foreground leading-snug">{rec.title}</p>
                    <p className="text-[12px] text-muted-foreground mt-1.5 leading-relaxed">{rec.rationale}</p>
                    <p className="text-[12px] text-primary/90 mt-2 font-medium">{rec.action}</p>
                  </div>
                  <div className="shrink-0 w-10 h-10 rounded-full border border-primary/30 bg-primary/10 flex items-center justify-center">
                    <span className="text-[12px] font-bold text-primary tabular-nums">{rec.impact}</span>
                  </div>
                </div>
              </div>
            ))}
            {!data.recommendations?.length ? <EmptyHint>No recommendations yet.</EmptyHint> : null}
          </div>
        </Section>
      </div>

      {/* 2. Feature Adoption */}
      <Section title="Feature Adoption" subtitle="Active users, frequency, completion, trends — with AI status detection" icon={TrendingUp}>
        <div className="overflow-x-auto -mx-1">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-border/50 text-[12px] uppercase tracking-wider text-muted-foreground">
                <th className="pb-2 pr-3 font-semibold">Feature</th>
                <th className="pb-2 pr-3 font-semibold">Users</th>
                <th className="pb-2 pr-3 font-semibold">Freq</th>
                <th className="pb-2 pr-3 font-semibold">Avg time</th>
                <th className="pb-2 pr-3 font-semibold">Complete</th>
                <th className="pb-2 pr-3 font-semibold">Repeat</th>
                <th className="pb-2 pr-3 font-semibold">7d</th>
                <th className="pb-2 pr-3 font-semibold">30d</th>
                <th className="pb-2 font-semibold">AI status</th>
              </tr>
            </thead>
            <tbody>
              {(data.featureAdoption || []).map((f) => {
                const st = STATUS_LABEL[f.status] || STATUS_LABEL.stable;
                return (
                  <tr key={f.id} className="border-b border-border/30 last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{f.label}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{f.activeUsers}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{f.usageFrequency}×</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{f.avgTimeMin}m</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{f.completionRate}%</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">{f.repeatUsage}%</td>
                    <td className="py-2.5 pr-3"><TrendBadge value={f.trend7} /></td>
                    <td className="py-2.5 pr-3"><TrendBadge value={f.trend30} /></td>
                    <td className="py-2.5">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[12px] font-semibold border ${st.className}`}>
                        {st.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* 3. User Journey Intelligence */}
        <Section title="User Journey Intelligence" subtitle="Highest converting, abandonment, and common paths" icon={Users}>
          {(data.journeys || []).length === 0 ? (
            <EmptyHint>Journeys appear once live navigation events stream in.</EmptyHint>
          ) : (
            <div className="space-y-4">
              {data.journeys.map((j) => {
                const meta = JOURNEY_TYPE[j.type] || JOURNEY_TYPE.common_path;
                return (
                  <div key={j.id} className="rounded-lg border border-border/40 bg-secondary/15 p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-[14px] font-semibold">{j.name}</p>
                      <span className={`text-[12px] font-bold uppercase tracking-wide ${meta.tone}`}>{meta.label}</span>
                    </div>
                    <JourneyFlow steps={j.steps} />
                    <div className="flex gap-4 mt-2.5 text-[12px] text-muted-foreground">
                      <span>{j.users} users</span>
                      <span className="tabular-nums">{j.conversion}% conversion</span>
                    </div>
                    <p className="text-[12px] text-foreground/80 mt-2 leading-relaxed">
                      <span className="text-primary font-semibold">Why: </span>
                      {j.why}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        {/* 4. Drop-off Analysis */}
        <Section title="Drop-off Analysis" subtitle="Where users leave — causes and fixes" icon={TrendingDown}>
          {(data.dropOffs || []).length === 0 ? (
            <EmptyHint>Drop-off funnels populate from production session paths.</EmptyHint>
          ) : (
            <div className="space-y-4">
              {data.dropOffs.map((d) => (
                <div key={d.id} className="rounded-lg border border-border/40 bg-secondary/15 p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <JourneyFlow steps={d.path} />
                    <span className="text-[14px] font-bold text-[#B91C1C] tabular-nums shrink-0">{d.dropOffRate}%</span>
                  </div>
                  <p className="text-[12px] uppercase tracking-[0.04em] font-semibold text-muted-foreground mb-1.5">Possible causes</p>
                  <ul className="space-y-1 mb-3">
                    {d.causes.map((c) => (
                      <li key={c} className="text-[12px] text-muted-foreground pl-2 border-l-2 border-red-500/30">{c}</li>
                    ))}
                  </ul>
                  <p className="text-[12px] uppercase tracking-[0.04em] font-semibold text-muted-foreground mb-1.5">Suggested improvements</p>
                  <ul className="space-y-1">
                    {d.suggestions.map((s) => (
                      <li key={s} className="text-[12px] text-foreground/85 flex gap-1.5">
                        <Lightbulb className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* 5. Realtor Success Intelligence */}
        <Section title="Realtor Success Intelligence" subtitle="Behavior patterns correlated with buyer engagement" icon={Users}>
          {(data.realtorBehaviors || []).length === 0 ? (
            <EmptyHint>Realtor success correlations unlock with live share and response events.</EmptyHint>
          ) : (
            <>
              <div className="space-y-2 mb-4">
                {data.realtorBehaviors.map((r) => (
                  <div key={r.email || r.realtor} className="rounded-lg border border-border/40 bg-secondary/15 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-semibold">{r.realtor}</p>
                      <span className="text-[12px] font-bold text-[#15803D] tabular-nums">+{r.buyerEngagementLift}% engagement</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[
                        r.sharesWithin24h && 'Shares within 24h',
                        r.usesAiSummary && 'Uses AI Summary',
                        r.respondsQuickly && 'Responds quickly',
                        r.receivesBuyerNotes && 'Receives buyer notes',
                      ]
                        .filter(Boolean)
                        .map((label) => (
                          <span
                            key={String(label)}
                            className="text-[12px] font-medium px-2 py-0.5 rounded-md border border-border/50 bg-card text-muted-foreground"
                          >
                            {label}
                          </span>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {(data.realtorInsights || []).map((t) => (
                  <InsightQuote key={t}>{t}</InsightQuote>
                ))}
              </div>
            </>
          )}
        </Section>

        {/* 6. Buyer Collaboration Intelligence */}
        <Section title="Buyer Collaboration Intelligence" subtitle="Family invites, shares, pins, discussions" icon={Users}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">
            {[
              { label: 'Family invites', value: data.collaboration?.familyInvitations },
              { label: 'Shared listings', value: data.collaboration?.sharedListings },
              { label: 'Notes created', value: data.collaboration?.notesCreated },
              { label: 'Pins dropped', value: data.collaboration?.pinsDropped },
              { label: 'Discussions', value: data.collaboration?.discussionsStarted },
              { label: 'Comparisons', value: data.collaboration?.propertyComparisons },
            ].map((m) => (
              <div key={m.label} className="rounded-lg border border-border/40 bg-secondary/20 px-3 py-2.5">
                <p className="text-[12px] uppercase tracking-wider text-muted-foreground font-semibold">{m.label}</p>
                <p className="text-xl font-bold tabular-nums mt-0.5">{m.value ?? 0}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {(data.collaboration?.insights || []).map((t) => (
              <InsightQuote key={t}>{t}</InsightQuote>
            ))}
          </div>
        </Section>
      </div>

      {data.meta?.primaryRealtor || (isProduction && data.meta) ? (
        <p className="text-[12px] text-muted-foreground text-center pb-2">
          {isProduction
            ? `Live platform · ${data.meta.listings || 0} listings · ${data.meta.buyers || 0} buyers · ${data.meta.realtors || 0} realtors`
            : `Connected demo ecosystem · ${data.meta.listings} listings · ${data.meta.buyers} buyers · ${data.meta.realtors} realtors · led by ${data.meta.primaryRealtor}`}
        </p>
      ) : null}
    </div>
  );
}