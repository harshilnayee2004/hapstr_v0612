import { Link } from "react-router-dom";
import { X, Phone, Mail, MapPin, Clock, User, ExternalLink } from "lucide-react";
import ProbabilityGauge from "../ProbabilityGauge";
import IntentBadge from "../IntentBadge";
import StatusBadge from "../StatusBadge";

function getIntentBorder(score) {
  if (score <= 30) return "border-green-500/30";
  if (score <= 60) return "border-yellow-500/30";
  if (score <= 80) return "border-orange-500/30";
  return "border-red-500/30";
}

export default function SellerPropertyDetailPanel({ property, lead, onClose }) {
  if (!property || !lead) return null;

  const score = property.seller_probability || lead.seller_intent_score || 0;

  return (
    <div className="fixed inset-0 z-[2000] flex justify-end">
      <button
        type="button"
        aria-label="Close property details"
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className={`relative w-full max-w-md h-full bg-card border-l border-border/60 shadow-2xl overflow-y-auto ${getIntentBorder(score)} border-l-2`}>
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 p-2 rounded-lg bg-black/40 hover:bg-black/60 text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative h-44 overflow-hidden">
          <img
            src={property.image_url || "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600&h=400&fit=crop"}
            alt={property.address}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4">
            <div className="flex items-center gap-1.5 text-white/90">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="text-sm font-semibold">{property.address}</span>
            </div>
            <p className="text-xs text-white/65 mt-0.5">
              {property.city}, {property.state} {property.zip_code}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <ProbabilityGauge score={score} size="sm" />
            <IntentBadge score={lead.seller_intent_score} />
          </div>

          <div className="space-y-3 pt-1 border-t border-border/40">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-muted-foreground" />
              <p className="text-sm font-semibold text-foreground">{lead.owner_name}</p>
            </div>

            {lead.owner_phone && (
              <a
                href={`tel:${lead.owner_phone}`}
                className="flex items-center gap-2 text-sm text-primary hover:underline"
              >
                <Phone className="w-4 h-4" />
                {lead.owner_phone}
              </a>
            )}

            {lead.owner_email && (
              <a
                href={`mailto:${lead.owner_email}`}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"
              >
                <Mail className="w-4 h-4" />
                {lead.owner_email}
              </a>
            )}
          </div>

          {lead.ai_explanation && (
            <div className="rounded-xl bg-secondary/50 border border-border/40 p-4">
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                AI Signal
              </p>
              <p className="text-sm text-foreground leading-relaxed">{lead.ai_explanation}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={lead.lead_status} />
            {lead.property_condition && (
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                lead.property_condition === "Excellent" ? "bg-emerald-500/15 text-emerald-400" :
                lead.property_condition === "Good" ? "bg-blue-500/15 text-blue-400" :
                lead.property_condition === "Fair" ? "bg-yellow-500/15 text-yellow-400" :
                "bg-red-500/15 text-red-400"
              }`}>
                {lead.property_condition} condition
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {property.likely_listing_timeframe && (
              <div className="rounded-lg bg-secondary/40 px-3 py-2.5">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Likely listing</p>
                <p className="text-sm font-semibold text-foreground mt-0.5">{property.likely_listing_timeframe}</p>
              </div>
            )}
            {lead.assigned_agent && (
              <div className="rounded-lg bg-secondary/40 px-3 py-2.5">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Assigned agent</p>
                <p className="text-sm font-semibold text-foreground mt-0.5">{lead.assigned_agent}</p>
              </div>
            )}
            {lead.last_activity && (
              <div className="rounded-lg bg-secondary/40 px-3 py-2.5 col-span-2">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Last activity
                </p>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {new Date(lead.last_activity).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              { label: "OCC", value: property.occupancy_score },
              { label: "MNT", value: property.maintenance_score },
              { label: "DST", value: property.distress_score },
            ].map(({ label, value }) => (
              <div key={label} className="text-center rounded-lg bg-secondary/30 py-2">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
                <p className="text-sm font-bold tabular-nums text-foreground">{value || 0}</p>
              </div>
            ))}
          </div>

          <Link
            to={`/property/${property.id}`}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            Full property analysis
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
