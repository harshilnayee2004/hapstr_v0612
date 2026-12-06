import { useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { MapContainer, CircleMarker, Popup } from "react-leaflet";
import DarkBasemapLayers, { DARK_BASEMAP_MAX_ZOOM } from "@/components/maps/DarkBasemapLayers";
import { MapPin, ExternalLink, Building2, ChevronLeft, ChevronRight, Phone, Mail, Search } from "lucide-react";
import ProbabilityGauge from "../components/ProbabilityGauge";
import IntentBadge from "../components/IntentBadge";
import StatusBadge from "../components/StatusBadge";
import SellerPropertyDetailPanel from "../components/seller/SellerPropertyDetailPanel";
import { useWorkspaceProperties } from "@/hooks/useWorkspaceData";
import { useWorkspaceMode } from "@/hooks/useWorkspaceMode";
import { resolveSellerLeadForProperty } from "@/data/demoSellerIntelligence";
import "leaflet/dist/leaflet.css";

function getMarkerColor(score) {
  if (score <= 30) return "#22c55e";
  if (score <= 60) return "#eab308";
  if (score <= 80) return "#f97316";
  return "#ef4444";
}

function getIntentLabel(score) {
  if (score <= 30) return "Low";
  if (score <= 60) return "Medium";
  if (score <= 80) return "High";
  return "Very High";
}

function getIntentBorder(score) {
  if (score <= 30) return "border-green-500/30";
  if (score <= 60) return "border-yellow-500/30";
  if (score <= 80) return "border-orange-500/30";
  return "border-red-500/30";
}

function MergedPropertyCard({ property, lead, active, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(property)}
      className={`group block w-full text-left rounded-xl border-2 ${getIntentBorder(property.seller_probability || 0)} bg-card hover:bg-secondary/50 transition-all duration-300 overflow-hidden ${
        active ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""
      }`}
    >
      <div className="relative h-32 overflow-hidden">
        <img
          src={property.image_url || "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600&h=400&fit=crop"}
          alt={property.address}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute bottom-2 left-2 right-2">
          <p className="text-xs font-medium text-white truncate">{property.address}</p>
          <p className="text-[10px] text-white/60">{property.city}, {property.state}</p>
        </div>
      </div>

      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <ProbabilityGauge score={property.seller_probability || 0} size="sm" />
          {lead && <IntentBadge score={lead.seller_intent_score} />}
        </div>

        {/* Owner info from seller lead */}
        {lead && (
          <div className="pt-2 border-t border-border/40 space-y-1">
            {lead.owner_name && (
              <p className="text-xs font-semibold text-foreground">{lead.owner_name}</p>
            )}
            {lead.owner_phone && (
              <a href={`tel:${lead.owner_phone}`} onClick={e => e.stopPropagation()}
                className="flex items-center gap-1 text-[11px] text-primary hover:underline">
                <Phone className="w-3 h-3" />{lead.owner_phone}
              </a>
            )}
            {lead.owner_email && (
              <a href={`mailto:${lead.owner_email}`} onClick={e => e.stopPropagation()}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary">
                <Mail className="w-3 h-3" />{lead.owner_email}
              </a>
            )}
            {lead.ai_explanation && (
              <p className="text-[10px] text-muted-foreground leading-tight line-clamp-2" title={lead.ai_explanation}>
                {lead.ai_explanation}
              </p>
            )}
            <div className="flex items-center justify-between pt-1">
              <StatusBadge status={lead.lead_status} />
            </div>
          </div>
        )}

        {!lead && property.likely_listing_timeframe && (
          <p className="text-[10px] text-muted-foreground">
            Listing est: <span className="font-semibold text-foreground">{property.likely_listing_timeframe}</span>
          </p>
        )}
      </div>
    </button>
  );
}

export default function MapView() {
  const { basePath } = useWorkspaceMode();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedProperty, setSelectedProperty] = useState(null);

  const { properties, sellerLeads, isLoading: loadingProps } = useWorkspaceProperties();

  // Index seller leads by address for fast lookup
  // SellerLead.property_address may be full (e.g. "1423 Maple Drive, Seattle WA 98103")
  // while Property.address is just the street — match on substring
  const leadsByAddress = useMemo(() => {
    const map = {};
    sellerLeads.forEach((l) => {
      if (l.property_address) {
        // Index by the first segment (street address portion before the first comma)
        const streetKey = l.property_address.split(",")[0].trim().toLowerCase();
        map[streetKey] = l;
      }
    });
    return map;
  }, [sellerLeads]);

  const resolveLead = useCallback((property) => {
    const fromIndex = leadsByAddress[property.address?.toLowerCase()];
    if (fromIndex) return fromIndex;
    return resolveSellerLeadForProperty(property);
  }, [leadsByAddress]);

  const selectedLead = useMemo(
    () => (selectedProperty ? resolveLead(selectedProperty) : null),
    [selectedProperty, resolveLead],
  );

  const filteredProperties = properties.filter((p) =>
    !search ||
    p.address?.toLowerCase().includes(search.toLowerCase()) ||
    p.city?.toLowerCase().includes(search.toLowerCase())
  );

  const validProperties = properties.filter((p) => p.latitude && p.longitude);
  const center = validProperties.length > 0
    ? [validProperties[0].latitude, validProperties[0].longitude]
    : [39.8283, -98.5795];

  return (
    <>
    {/* Daisy fix: fills the scroll area at every width; on phones the list is a bottom sheet over
        the map (was a clipped 320px side panel), and the page gets a real h1. */}
    <div className="absolute inset-x-0 top-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex flex-col-reverse overflow-hidden md:flex-row lg:bottom-0">
      <h1 className="sr-only">Map</h1>
      {/* Sidebar (bottom sheet on phones) */}
      <div className={`relative z-[1001] flex-shrink-0 bg-card flex flex-col transition-all duration-300 overflow-hidden max-md:w-full max-md:rounded-t-2xl max-md:border-t max-md:border-border/60 max-md:shadow-[0_-8px_24px_rgba(15,23,42,0.10)] md:border-r md:border-border/60 ${sidebarOpen ? "md:w-80 max-md:h-[45%]" : "md:w-0 max-md:h-[64px]"}`}>
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? "Collapse property list" : "Expand property list"}
          className="flex w-full shrink-0 justify-center pt-2 pb-1 md:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-slate-300" aria-hidden />
        </button>
        <div className="p-3 border-b border-border/50 shrink-0 max-md:pt-1">
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="w-4 h-4 text-primary" />
            <h2 className="font-display font-bold text-foreground text-sm">Properties</h2>
            <span className="text-xs text-muted-foreground ml-auto">{properties.length} tracked</span>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search address or city..."
              className="w-full pl-7 pr-3 py-1.5 text-xs bg-secondary border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {loadingProps ? (
            Array(4).fill(0).map((_, i) => (
              <div key={i} className="h-40 bg-secondary rounded-xl animate-pulse" />
            ))
          ) : filteredProperties.length === 0 ? (
            <div className="text-center py-10">
              <Building2 className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-xs text-muted-foreground">No properties found</p>
            </div>
          ) : (
            filteredProperties.map((p) => (
              <MergedPropertyCard
                key={p.id}
                property={p}
                lead={resolveLead(p)}
                active={selectedProperty?.id === p.id}
                onSelect={setSelectedProperty}
              />
            ))
          )}
        </div>
      </div>

      {/* Toggle button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="absolute z-[1001] top-1/2 -translate-y-1/2 hidden md:block bg-card border border-border/60 rounded-r-lg p-1.5 text-muted-foreground hover:text-foreground transition-all"
        style={{ left: sidebarOpen ? "320px" : "0px" }}
        aria-label={sidebarOpen ? "Hide property list" : "Show property list"}
      >
        {sidebarOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {/* Map */}
      <div className="flex-1 relative min-h-0">
        {/* Legend (compact chip row on phones) */}
        <div className="absolute left-2 right-2 top-2 z-[1000] flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-border/50 bg-card/95 px-3 py-2 backdrop-blur md:left-auto md:right-4 md:top-4 md:block md:space-y-2 md:p-4">
          <h3 className="hidden text-xs font-bold text-foreground uppercase tracking-wider md:block">Intent Level</h3>
          <span className="text-[11px] font-semibold text-foreground md:hidden">Intent</span>
          {[
            { color: "#22c55e", label: "Low (0-30%)", short: "Low" },
            { color: "#eab308", label: "Medium (31-60%)", short: "Medium" },
            { color: "#f97316", label: "High (61-80%)", short: "High" },
            { color: "#ef4444", label: "Very High (81-100%)", short: "Very high" },
          ].map(({ color, label, short }) => (
            <div key={label} className="flex items-center gap-1.5 md:gap-2">
              <div className="h-2.5 w-2.5 rounded-full md:h-3 md:w-3" style={{ backgroundColor: color }} />
              <span className="text-[11px] text-muted-foreground md:hidden">{short}</span>
              <span className="hidden text-xs text-muted-foreground md:inline">{label}</span>
            </div>
          ))}
        </div>

        {loadingProps ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
          </div>
        ) : validProperties.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <MapPin className="w-12 h-12 text-muted-foreground mb-4" />
            <h2 className="font-display text-lg font-bold text-foreground">No mapped properties</h2>
            <p className="text-sm text-muted-foreground mt-1">Analyze properties from the dashboard to see them on the map.</p>
            <Link to={basePath} className="text-primary text-sm mt-3 hover:underline">Go to Dashboard</Link>
          </div>
        ) : (
          <MapContainer center={center} zoom={5} maxZoom={DARK_BASEMAP_MAX_ZOOM} className="h-full w-full" style={{ background: "hsl(222, 47%, 6%)" }}>
            <DarkBasemapLayers />
            {validProperties.map((property) => {
              const prob = property.seller_probability || 0;
              const color = getMarkerColor(prob);
              return (
                <CircleMarker
                  key={property.id}
                  center={[property.latitude, property.longitude]}
                  radius={8 + (prob / 100) * 8}
                  pathOptions={{ color, fillColor: color, fillOpacity: 0.6, weight: 2 }}
                >
                  <Popup className="hapstr-popup">
                    <div className="p-1 min-w-[200px]">
                      <p className="font-bold text-sm">{property.address}</p>
                      <p className="text-xs text-gray-500">{property.city}, {property.state}</p>
                      <div className="flex items-center justify-between mt-2">
                        <div>
                          <span className="text-2xl font-bold" style={{ color }}>{prob}%</span>
                          <span className="text-xs text-gray-500 ml-1">{getIntentLabel(prob)} Intent</span>
                        </div>
                        <Link
                          to={`/property/${property.id}`}
                          className="flex items-center gap-1 text-xs text-blue-500 hover:underline"
                        >
                          Details <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        )}
      </div>
    </div>

    {selectedProperty && selectedLead && (
      <SellerPropertyDetailPanel
        property={selectedProperty}
        lead={selectedLead}
        onClose={() => setSelectedProperty(null)}
      />
    )}
    </>
  );
}