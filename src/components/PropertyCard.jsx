import { Link } from "react-router-dom";
import { MapPin, Calendar, ArrowRight } from "lucide-react";
import ProbabilityGauge from "./ProbabilityGauge";

function getIntentBorder(score) {
  if (score <= 30) return "border-green-500/30";
  if (score <= 60) return "border-yellow-500/30";
  if (score <= 80) return "border-orange-500/30";
  return "border-red-500/30";
}

export default function PropertyCard({ property }) {
  const prob = property.seller_probability || 0;

  return (
    <Link
      to={`/property/${property.id}`}
      className={`group block rounded-xl border-2 ${getIntentBorder(prob)} bg-card hover:bg-secondary/50 transition-all duration-300 overflow-hidden`}
    >
      <div className="relative h-40 overflow-hidden">
        <img
          src={property.image_url || "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600&h=400&fit=crop"}
          alt={property.address}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute bottom-3 left-3 right-3">
          <div className="flex items-center gap-1.5 text-white/90">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="text-sm font-medium truncate">{property.address}</span>
          </div>
          <p className="text-xs text-white/60 mt-0.5">{property.city}, {property.state} {property.zip_code}</p>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between">
          <ProbabilityGauge score={prob} size="sm" />
          <div className="text-right space-y-1">
            {property.likely_listing_timeframe && (
              <p className="text-xs text-muted-foreground">
                Likely listing in
                <span className="block text-sm font-semibold text-foreground">{property.likely_listing_timeframe}</span>
              </p>
            )}
            {property.last_observation_date && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground justify-end">
                <Calendar className="w-3 h-3" />
                {property.last_observation_date}
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-between">
          <div className="flex gap-3">
            {[
              { label: "OCC", value: property.occupancy_score },
              { label: "MNT", value: property.maintenance_score },
              { label: "DST", value: property.distress_score },
            ].map(({ label, value }) => (
              <div key={label} className="text-center">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
                <p className="text-sm font-bold tabular-nums text-foreground">{value || 0}</p>
              </div>
            ))}
          </div>
          <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
        </div>
      </div>
    </Link>
  );
}