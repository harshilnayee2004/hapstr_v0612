import { Link } from 'react-router-dom';

export default function JourneyStageCard({
  n,
  title,
  sub,
  cta,
  to,
  children,
  active = false,
  done = false,
  showCta = true,
  variant = 'brand',
}) {
  const calm = variant === 'calm';

  return (
    <div
      aria-current={active ? 'step' : undefined}
      className={`flex min-w-0 flex-1 flex-col rounded-3xl border p-3.5 shadow-sm ${
        calm
          ? `border-black/[0.06] bg-white text-slate-900 ${
              active ? 'ring-2 ring-slate-900' : done ? 'opacity-80' : ''
            }`
          : `workspace-light border-border bg-muted text-foreground ${active ? 'ring-2 ring-primary' : ''}`
      }`}
    >
      <div className="flex min-h-10 items-center gap-2">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
            calm
              ? done && !active
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-white'
              : 'bg-primary text-primary-foreground'
          }`}
        >
          {done && !active ? '✓' : n}
        </span>
        <h3 className="text-sm font-bold leading-tight">{title}</h3>
      </div>
      <p
        className={`mt-1.5 text-[11px] leading-snug md:min-h-16 ${
          calm ? 'text-slate-500' : 'text-muted-foreground'
        }`}
      >
        {sub}
      </p>
      <div className="mt-3 flex-1 space-y-2">{children}</div>
      {showCta ? (
        <Link
          to={to}
          className={`mt-3 inline-flex min-h-10 w-full items-center justify-center rounded-full px-3 py-2 text-center text-[12px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
            calm
              ? 'bg-slate-900 text-white focus-visible:ring-slate-400'
              : 'rounded-lg bg-primary text-primary-foreground focus-visible:ring-ring'
          }`}
        >
          {cta}
        </Link>
      ) : null}
    </div>
  );
}
