import { TrendingUp, TrendingDown } from "lucide-react";

export default function MetricCard({ title, value, change, changeLabel, icon: Icon, accent }) {
  const isPositive = parseFloat(change) >= 0;

  return (
    <div className="bg-card border border-border/60 rounded-xl p-4 hover:border-primary/30 transition-colors">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{title}</p>
          <p className="text-2xl font-display font-bold text-foreground mt-1.5 tabular-nums">{value}</p>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accent || "bg-primary/10"}`}>
          <Icon className="w-5 h-5 text-primary" />
        </div>
      </div>
      {change !== undefined && (
        <div className={`flex items-center gap-1 mt-3 text-xs font-medium ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
          {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
          {isPositive ? "+" : ""}{change}% {changeLabel || "vs last month"}
        </div>
      )}
    </div>
  );
}