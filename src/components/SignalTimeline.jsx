import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

export default function SignalTimeline({ history = [] }) {
  if (!history || history.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
        Timeline data will appear as the property is tracked over time
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="probGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="hsl(168, 84%, 45%)" stopOpacity={0.3} />
            <stop offset="95%" stopColor="hsl(168, 84%, 45%)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 30%, 18%)" />
        <XAxis dataKey="date" tick={{ fill: "hsl(215, 20%, 55%)", fontSize: 11 }} />
        <YAxis domain={[0, 100]} tick={{ fill: "hsl(215, 20%, 55%)", fontSize: 11 }} />
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(222, 40%, 10%)",
            border: "1px solid hsl(222, 30%, 18%)",
            borderRadius: "8px",
            fontSize: "12px",
            color: "hsl(210, 40%, 96%)",
          }}
        />
        <Area type="monotone" dataKey="probability" stroke="hsl(168, 84%, 45%)" fill="url(#probGradient)" strokeWidth={2} name="Probability" />
        <Area type="monotone" dataKey="occupancy" stroke="#22c55e" fill="none" strokeWidth={1.5} strokeDasharray="4 4" name="Occupancy" />
        <Area type="monotone" dataKey="maintenance" stroke="#eab308" fill="none" strokeWidth={1.5} strokeDasharray="4 4" name="Maintenance" />
      </AreaChart>
    </ResponsiveContainer>
  );
}