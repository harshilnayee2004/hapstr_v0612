import { Star, Trophy } from "lucide-react";

export default function ImpactBanner({ dealsClosed }) {
  return (
    <div
      className="rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#1A1A2E]/15"
      style={{ background: 'linear-gradient(135deg, rgba(255,61,139,0.08) 0%, rgba(107,63,160,0.06) 100%)' }}>
      <div className="flex items-center gap-4">
        <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
          style={{ background: 'rgba(255,61,139,0.15)' }}>
          <Star className="w-5 h-5" style={{ color: '#1A1A2E' }} fill="currentColor" />
        </div>
        <div>
          <h2 className="font-display font-bold text-lg" style={{ color: '#1a1a2e' }}>
            You're Turning Actions Into Results!
          </h2>
          <p className="text-sm mt-0.5" style={{ color: '#6b7280' }}>
            Here's how your effort this month created real engagement and led to closed deals.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 pl-0 sm:pl-4 sm:border-l sm:border-[#1A1A2E]/15 shrink-0">
        <div className="sm:text-right">
          <p className="text-xs" style={{ color: '#9ca3af' }}>Closed Deals</p>
          <p className="text-2xl font-bold" style={{ color: '#1a1a2e' }}>{dealsClosed}</p>
          <p className="text-xs" style={{ color: '#1A1A2E' }}>Great job!</p>
        </div>
        <div className="w-11 h-11 rounded-full flex items-center justify-center"
          style={{ background: 'rgba(255,61,139,0.12)' }}>
          <Trophy className="w-5 h-5" style={{ color: '#1A1A2E' }} />
        </div>
      </div>
    </div>
  );
}
