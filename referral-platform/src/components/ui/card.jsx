import { cn } from '@/lib/utils';

export function Card({ className, children, ...props }) {
  return (
    <div className={cn('rounded-xl border border-ink/8 bg-paper shadow-sm', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ className, children }) {
  return <div className={cn('px-5 pt-5 pb-2', className)}>{children}</div>;
}

export function CardTitle({ className, children }) {
  return <h3 className={cn('font-display text-lg font-semibold text-ink', className)}>{children}</h3>;
}

export function CardDescription({ className, children }) {
  return <p className={cn('text-sm text-ink/60 mt-1', className)}>{children}</p>;
}

export function CardContent({ className, children }) {
  return <div className={cn('px-5 pb-5', className)}>{children}</div>;
}

export function Badge({ className, variant = 'default', children }) {
  const variants = {
    default: 'bg-ink/8 text-ink',
    teal: 'bg-teal/10 text-teal',
    amber: 'bg-amber/10 text-amber',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', variants[variant], className)}>
      {children}
    </span>
  );
}

export function ScoreRing({ score, size = 64 }) {
  const pct = Math.min(100, Math.max(0, score || 0));
  const color = pct >= 75 ? '#0F766E' : pct >= 50 ? '#D97706' : '#94a3b8';
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth="4" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="4"
          strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
          className="transition-all duration-700" />
      </svg>
      <span className="absolute font-display text-lg font-bold text-ink">{score}</span>
    </div>
  );
}

export function MetricCard({ label, value, sub, trend }) {
  return (
    <Card className="p-4 md:p-5">
      <p className="text-[11px] md:text-xs font-medium text-ink/50 uppercase tracking-wide">{label}</p>
      <p className="font-display text-xl md:text-2xl font-bold text-ink mt-1.5 tabular-nums leading-none">{value}</p>
      {sub && <p className="text-[11px] text-ink/45 mt-1.5">{sub}</p>}
      {trend != null && (
        <p className={cn('text-xs mt-1 font-medium', trend > 0 ? 'text-teal' : 'text-ink/50')}>
          {trend > 0 ? '+' : ''}
          {trend}% vs last month
        </p>
      )}
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && <Icon className="h-10 w-10 text-ink/20 mb-4" />}
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink/60 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSpinner({ className }) {
  return (
    <div className={cn('flex items-center justify-center py-12', className)}>
      <div className="h-6 w-6 border-2 border-ink/10 border-t-teal rounded-full animate-spin" />
    </div>
  );
}
