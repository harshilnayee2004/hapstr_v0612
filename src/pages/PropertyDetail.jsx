import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, MapPin, Calendar, Trash2, Clock, Home, Wrench, AlertTriangle, Users, Hammer, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import ProbabilityGauge from "../components/ProbabilityGauge";
import ScoreBar from "../components/ScoreBar";
import SignalRadar from "../components/SignalRadar";
import SignalTimeline from "../components/SignalTimeline";

import { getDemoPropertyById } from "@/data/demoSellerIntelligence";

export default function PropertyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: property, isLoading } = useQuery({
    queryKey: ["property", id],
    queryFn: async () => {
      const demo = getDemoPropertyById(id);
      if (demo) return demo;
      return base44.entities.Property.get(id);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => base44.entities.Property.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      navigate("/");
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <p className="text-muted-foreground">Property not found</p>
        <Link to="/app/listings" className="text-primary mt-2 inline-block">Back to listings</Link>
      </div>
    );
  }

  const scores = [
    { label: "Occupancy", score: property.occupancy_score, icon: <Home className="w-4 h-4" />, desc: "Vehicle activity, mailbox status, human presence" },
    { label: "Maintenance", score: property.maintenance_score, icon: <Wrench className="w-4 h-4" />, desc: "Lawn, exterior, driveway, fence condition" },
    { label: "Distress", score: property.distress_score, icon: <AlertTriangle className="w-4 h-4" />, desc: "Storm damage, boarded windows, fire/flood signs" },
    { label: "Transition", score: property.transition_score, icon: <Users className="w-4 h-4" />, desc: "Occupancy pattern changes detected" },
    { label: "Seller Preparation", score: property.seller_preparation_score, icon: <Hammer className="w-4 h-4" />, desc: "Improvements, cleanup activity, contractors" },
    { label: "Neighborhood", score: property.neighborhood_score, icon: <Building className="w-4 h-4" />, desc: "Nearby listings, sales trends, development" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link to="/app/listings" aria-label="Back to listings" className="hidden md:inline-flex p-2 rounded-lg hover:bg-secondary transition-colors">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-foreground">{property.address}</h1>
            <div className="flex items-center gap-3 mt-0.5">
              {[property.city, [property.state, property.zip_code].filter(Boolean).join(" ")].filter(Boolean).join(", ") ? (
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="w-3.5 h-3.5" />
                  {[property.city, [property.state, property.zip_code].filter(Boolean).join(" ")].filter(Boolean).join(", ")}
                </span>
              ) : null}
              {property.last_observation_date && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="w-3 h-3" />
                  Last observed: {property.last_observation_date}
                </span>
              )}
            </div>
          </div>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Delete property" className="text-muted-foreground hover:text-destructive">
              <Trash2 className="w-4 h-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove this property?</AlertDialogTitle>
              <AlertDialogDescription>This will permanently remove the property and all its signal history.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => deleteMutation.mutate()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: Image + Gauge */}
        <div className="space-y-4">
          <div className="rounded-xl overflow-hidden border border-border/50">
            <img
              src={property.image_url || "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600&h=400&fit=crop"}
              alt={property.address}
              className="w-full h-48 sm:h-56 object-cover"
            />
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-6 flex flex-col items-center">
            <ProbabilityGauge score={property.seller_probability || 0} size="lg" />
            {property.likely_listing_timeframe && (
              <div className="mt-4 text-center">
                <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                  <Clock className="w-3.5 h-3.5" />
                  Likely to list within
                </div>
                <p className="text-lg font-display font-bold text-foreground mt-0.5">{property.likely_listing_timeframe}</p>
              </div>
            )}
          </div>
        </div>

        {/* Center: Scores */}
        <div className="space-y-4">
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-foreground mb-5">Signal Breakdown</h2>
            <div className="space-y-4">
              {scores.map((s, i) => (
                <div key={s.label}>
                  <ScoreBar label={s.label} score={s.score || 0} icon={s.icon} delay={i * 0.1} />
                  <p className="text-[11px] text-muted-foreground mt-0.5 pl-6">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Weight breakdown */}
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <h3 className="font-display text-sm font-bold text-foreground mb-3">Score Weights</h3>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Occupancy", weight: "15%" },
                { label: "Maintenance", weight: "20%" },
                { label: "Distress", weight: "25%" },
                { label: "Transition", weight: "20%" },
                { label: "Preparation", weight: "15%" },
                { label: "Neighborhood", weight: "5%" },
              ].map((w) => (
                <div key={w.label} className="text-center p-2 rounded-lg bg-secondary/50">
                  <p className="text-xs text-muted-foreground">{w.label}</p>
                  <p className="text-sm font-bold text-foreground">{w.weight}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Radar + Timeline */}
        <div className="space-y-4">
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-foreground mb-2">Signal Radar</h2>
            <SignalRadar property={property} />
          </div>
          <div className="bg-card border border-border/50 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-foreground mb-2">Signal History</h2>
            <SignalTimeline history={property.signal_history} />
          </div>
        </div>
      </div>
    </div>
  );
}