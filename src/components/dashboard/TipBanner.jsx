import { Link } from "react-router-dom";
import { Lightbulb, ChevronRight } from "lucide-react";

export default function TipBanner() {
  return (
    <div
      className="rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border"
      style={{ background: "rgba(251,191,36,0.12)", borderColor: "rgba(251,191,36,0.35)" }}
    >
      <div className="flex items-center gap-2 text-sm" style={{ color: "#92400e" }}>
        <Lightbulb className="w-4 h-4 shrink-0" style={{ color: "#d97706" }} />
        Keep sharing and engaging! You&apos;re just a few more conversations away from your next
        deal.
      </div>
      <Link
        to="/app/analytics"
        className="flex items-center gap-1 text-xs font-semibold hover:opacity-70 transition-opacity shrink-0"
        style={{ color: "#b45309" }}
      >
        View Reports <ChevronRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
