import { Clock, MousePointerClick, Home, Brain, CalendarDays } from "lucide-react";
import { format } from "date-fns";
import { getPlatformActivity } from "@/lib/buyerLeads";
import IntentBadge from "../IntentBadge";
import StatusBadge from "../StatusBadge";

function sourceTone(src = "") {
  if (/facebook/i.test(src)) return "bg-blue-50 text-blue-700 ring-blue-200";
  if (/instagram|tiktok/i.test(src)) return "bg-pink-50 text-pink-700 ring-pink-200";
  if (/linkedin|twitter|x \(/i.test(src)) return "bg-sky-50 text-sky-700 ring-sky-200";
  if (/wechat|whatsapp/i.test(src)) return "bg-green-50 text-green-700 ring-green-200";
  if (/referral/i.test(src)) return "bg-purple-50 text-purple-700 ring-purple-200";
  if (/agent invitation/i.test(src)) return "bg-amber-50 text-amber-700 ring-amber-200";
  if (/website|google/i.test(src)) return "bg-teal-50 text-teal-700 ring-teal-200";
  if (/reddit/i.test(src)) return "bg-orange-50 text-orange-700 ring-orange-200";
  return "bg-slate-100 text-slate-600 ring-slate-200";
}

const PROFILE_STYLES = {
  "Family-Oriented": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "Investment-Focused": "bg-amber-50 text-amber-700 ring-amber-200",
  "Young Professional": "bg-blue-50 text-blue-700 ring-blue-200",
  "Retiree": "bg-purple-50 text-purple-700 ring-purple-200",
  "Unknown": "bg-slate-100 text-slate-600 ring-slate-200",
};

const READINESS_DOTS = {
  "Browsing": "bg-slate-400",
  "Evaluating": "bg-amber-400",
  "Serious": "bg-orange-500",
  "Ready to Buy": "bg-emerald-500",
};

function getSourceLabel(lead) {
  return lead.source || lead.first_touch_source || lead.traffic_source || null;
}

function formatSec(s) {
  if (!s) return "—";
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m`;
}

export default function BuyerLeadRow({ lead, onClick, isFamilyGroup = false, memberCount = 1 }) {
  const profile = lead.buyer_profile_type || "Unknown";
  const profileClass = PROFILE_STYLES[profile] || PROFILE_STYLES.Unknown;
  const readinessDot = READINESS_DOTS[lead.purchase_readiness] || "bg-slate-400";
  const source = getSourceLabel(lead);
  const activity = getPlatformActivity(lead);

  return (
    <tr onClick={() => onClick(lead)} className="cursor-pointer transition-colors hover:bg-slate-50">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3B9BE8]/10 text-[13px] font-bold text-[#2B7FC4]">
            {String(lead.lead_name || "?").slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 whitespace-nowrap font-semibold text-slate-900">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${readinessDot}`} title={lead.purchase_readiness} />
              {lead.lead_name}
              {isFamilyGroup && memberCount > 1 && (
                <span className="rounded-full bg-[#3B9BE8]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#2B7FC4]">
                  {memberCount} members
                </span>
              )}
            </p>
            <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${profileClass}`}>
              {profile}
            </span>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <IntentBadge score={lead.buyer_intent_score} />
      </td>
      <td className="px-4 py-3">
        <div className="flex gap-3 whitespace-nowrap text-xs text-slate-500">
          <span className="flex items-center gap-1" title="Visits">
            <MousePointerClick className="h-3.5 w-3.5" />
            {lead.number_of_visits || 0}
          </span>
          <span className="flex items-center gap-1" title="Session time">
            <Clock className="h-3.5 w-3.5" />
            {formatSec(lead.session_duration)}
          </span>
          <span className="flex items-center gap-1" title="Time on the 3D model">
            <Home className="h-3.5 w-3.5" />
            {formatSec(lead.model_time_spent)}
          </span>
        </div>
      </td>
      <td className="px-4 py-3">
        {lead.ai_key_priorities ? (
          <div className="flex max-w-[180px] items-center gap-1.5 text-xs text-slate-600">
            <Brain className="h-3.5 w-3.5 shrink-0 text-[#2B7FC4]" />
            <span className="truncate" title={lead.ai_key_priorities}>
              {lead.ai_key_priorities}
            </span>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={lead.status} />
      </td>
      <td className="px-4 py-3 text-xs">
        {source ? (
          <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 font-medium ring-1 ring-inset ${sourceTone(source)}`}>
            {source}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="px-4 py-3 text-xs">
        {activity ? (
          <div className="flex items-center gap-1.5 whitespace-nowrap text-slate-500">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#2B7FC4]" />
            <span className="font-semibold text-slate-900">{activity.activeDays}</span>
            <span>/ {activity.totalDays} days</span>
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
        {lead.last_activity ? format(new Date(lead.last_activity), "MMM d, h:mm a") : "—"}
      </td>
    </tr>
  );
}
