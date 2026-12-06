import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { intentColor } from '../lib/colorScale';

const TOOLTIP = { background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8 };
const GRID = 'hsl(215,30%,18%)';
const TICK = { fill: 'hsl(215,20%,50%)', fontSize: 11 };

function Panel({ title, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-border/60 bg-card p-4 ${className}`}>
      <h3 className="text-sm font-bold mb-3">{title}</h3>
      {children}
    </section>
  );
}

export function HeatMapFunnel({ funnel = [] }) {
  return (
    <Panel title="Buyer journey funnel">
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={funnel}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
            <XAxis dataKey="stage" tick={{ ...TICK, fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
            <YAxis tick={TICK} />
            <Tooltip contentStyle={TOOLTIP} />
            <Bar dataKey="value" fill="#ec4899" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {funnel.map((step) => (
          <span key={step.stage} className="text-[10px] px-2 py-1 rounded-full bg-secondary text-muted-foreground">
            {step.stage} {step.conversion}%
          </span>
        ))}
      </div>
    </Panel>
  );
}

export function HeatMapTimeCharts({ time = {} }) {
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Panel title="Most active hours">
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={time.byHour || []}>
              <defs>
                <linearGradient id="hourFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis dataKey="hour" tick={TICK} />
              <YAxis tick={TICK} />
              <Tooltip contentStyle={TOOLTIP} />
              <Area type="monotone" dataKey="value" stroke="#8b5cf6" fill="url(#hourFill)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Best follow-up: <span className="text-foreground font-semibold">{time.best_follow_up}</span>
          {' · '}Open house: <span className="text-foreground font-semibold">{time.best_open_house}</span>
        </p>
      </Panel>
      <Panel title="Most active days">
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={time.byDay || []}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
              <XAxis dataKey="day" tick={TICK} />
              <YAxis tick={TICK} />
              <Tooltip contentStyle={TOOLTIP} />
              <Bar dataKey="value" fill="#38bdf8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}

export function InteriorHeatPanel({ interior = [] }) {
  const max = Math.max(...interior.map((r) => r.views), 1);
  return (
    <Panel title="Interior heat map (3D walkthrough)">
      <div className="space-y-2.5">
        {interior.map((row) => (
          <div key={row.room}>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-medium">{row.room}</span>
              <span className="text-muted-foreground">{row.views} views · {row.avg_seconds}s avg</span>
            </div>
            <div className="h-2 rounded-full bg-secondary overflow-hidden">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(row.views / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function IntentDistribution({ data = [] }) {
  return (
    <Panel title="Buyer intent heat (1–9)">
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
            <XAxis dataKey="score" tick={TICK} />
            <YAxis tick={TICK} />
            <Tooltip contentStyle={TOOLTIP} />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {data.map((entry) => (
                <Cell key={entry.score} fill={intentColor(entry.score)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

export function CollaborationBars({ collaboration = [] }) {
  return (
    <Panel title="Collaboration heat">
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={collaboration} layout="vertical" margin={{ left: 24 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
            <XAxis type="number" tick={TICK} />
            <YAxis type="category" dataKey="label" width={110} tick={{ ...TICK, fontSize: 10 }} />
            <Tooltip contentStyle={TOOLTIP} />
            <Bar dataKey="value" fill="#34d399" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

export function SimplePie({ title, data = [] }) {
  const colors = ['#ec4899', '#8b5cf6', '#38bdf8', '#34d399', '#f59e0b', '#f97316'];
  return (
    <Panel title={title}>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={42} outerRadius={70}>
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={colors[i % colors.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

export function AiInsightsPanel({ insights = [] }) {
  return (
    <Panel title="AI insights">
      <ul className="space-y-2.5">
        {insights.map((text) => (
          <li key={text} className="text-sm text-foreground/90 rounded-lg border border-border/40 bg-secondary/20 px-3 py-2">
            {text}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ListingEngagementTable({ listings = [], onSelect }) {
  return (
    <Panel title="Listing engagement heat">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left py-2">Listing</th>
              <th className="text-left py-2">Score</th>
              <th className="text-left py-2">Views</th>
              <th className="text-left py-2">Saves</th>
              <th className="text-left py-2">Walkthroughs</th>
              <th className="text-left py-2">Showings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {listings.map((l) => (
              <tr key={l.id} className="hover:bg-secondary/20 cursor-pointer" onClick={() => onSelect?.(l)}>
                <td className="py-2 font-medium">{l.city} · {l.property_type}</td>
                <td className="py-2 tabular-nums text-primary font-semibold">{l.engagement_score}</td>
                <td className="py-2 tabular-nums">{l.views}</td>
                <td className="py-2 tabular-nums">{l.saves}</td>
                <td className="py-2 tabular-nums">{l.walkthroughs}</td>
                <td className="py-2 tabular-nums">{l.showings}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function RecentActivityFeed({ recent = [] }) {
  return (
    <Panel title="Recent activity">
      <div className="space-y-2 max-h-72 overflow-y-auto">
        {recent.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3 text-sm">
            <div>
              <p className="font-medium capitalize">{String(item.type).replace(/_/g, ' ')}</p>
              <p className="text-[11px] text-muted-foreground">{item.city} · intent {item.intent_score}/9</p>
            </div>
            <span className="text-[10px] text-muted-foreground whitespace-nowrap">
              {new Date(item.at).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
