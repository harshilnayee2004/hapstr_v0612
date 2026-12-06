import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Activity, TrendingUp, Target, Eye } from "lucide-react";
import SearchBar from "../components/SearchBar";
import PropertyCard from "../components/PropertyCard";

const HERO_IMG = "https://media.base44.com/images/public/6a1d108cdafa3260a424898e/9463ec225_generated_image.png";

export default function Home() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const { data: properties = [], isLoading } = useQuery({
    queryKey: ["properties"],
    queryFn: () => base44.entities.Property.list("-seller_probability", 50),
  });

  const handleSearch = async (query) => {
    setIsAnalyzing(true);
    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `You are analyzing a property for seller intent signals. The user searched: "${query}". 
Generate realistic property data for a property matching this search. If it's a specific address, use that. If it's a ZIP code or city, generate a realistic address in that area.

Generate realistic scores (0-100) for each signal category. Make the data feel real — not all scores should be the same. Create a believable scenario.

Also generate 4-6 historical data points spanning the last 12-18 months showing how scores changed over time. Make the timeline tell a story (e.g., gradual decline in occupancy, increasing maintenance issues).`,
      response_json_schema: {
        type: "object",
        properties: {
          address: { type: "string" },
          city: { type: "string" },
          state: { type: "string" },
          zip_code: { type: "string" },
          latitude: { type: "number" },
          longitude: { type: "number" },
          occupancy_score: { type: "number" },
          maintenance_score: { type: "number" },
          distress_score: { type: "number" },
          transition_score: { type: "number" },
          seller_preparation_score: { type: "number" },
          neighborhood_score: { type: "number" },
          seller_probability: { type: "number" },
          likely_listing_timeframe: { type: "string" },
          signal_history: {
            type: "array",
            items: {
              type: "object",
              properties: {
                date: { type: "string" },
                occupancy: { type: "number" },
                maintenance: { type: "number" },
                distress: { type: "number" },
                transition: { type: "number" },
                seller_preparation: { type: "number" },
                neighborhood: { type: "number" },
                probability: { type: "number" },
              },
            },
          },
        },
      },
    });

    const now = new Date().toISOString().split("T")[0];
    const property = await base44.entities.Property.create({
      ...result,
      image_url: `https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=600&h=400&fit=crop`,
      last_observation_date: now,
      status: "tracking",
    });

    queryClient.invalidateQueries({ queryKey: ["properties"] });
    setIsAnalyzing(false);
    navigate(`/property/${property.id}`);
  };

  const highIntent = properties.filter((p) => (p.seller_probability || 0) > 60);
  const avgProb = properties.length
    ? Math.round(properties.reduce((sum, p) => sum + (p.seller_probability || 0), 0) / properties.length)
    : 0;

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={HERO_IMG} alt="" className="w-full h-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20">
          <div className="max-w-3xl">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-foreground leading-tight tracking-tight">
              Predict Seller Intent
              <span className="block text-primary">Before the Listing</span>
            </h1>
            <p className="mt-4 text-lg text-muted-foreground max-w-xl">
              AI-powered visual intelligence that analyzes street-level and satellite signals to identify homeowners likely to sell — months before they list.
            </p>
          </div>
          <div className="mt-8">
            <SearchBar onSearch={handleSearch} isAnalyzing={isAnalyzing} />
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: Eye, label: "Properties Tracked", value: properties.length },
            { icon: Target, label: "High Intent", value: highIntent.length },
            { icon: TrendingUp, label: "Avg Probability", value: `${avgProb}%` },
            { icon: Activity, label: "Active Signals", value: properties.length * 6 },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="bg-card border border-border/50 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-foreground">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Properties Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 pb-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-display text-xl font-bold text-foreground">Tracked Properties</h2>
          <span className="text-sm text-muted-foreground">{properties.length} properties</span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
          </div>
        ) : properties.length === 0 ? (
          <div className="text-center py-20 bg-card border border-border/50 rounded-2xl">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Target className="w-8 h-8 text-primary" />
            </div>
            <h3 className="font-display text-lg font-semibold text-foreground">No properties yet</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
              Search for an address, ZIP code, or city above to start analyzing seller intent signals.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {properties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}