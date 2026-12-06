import { useCallback } from "react";
import { Flame, Globe2, Shield } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import HeatMapCanvas from "../components/HeatMapCanvas";
import HeatMapFilters from "../components/HeatMapFilters";
import HeatMapKpis from "../components/HeatMapKpis";
import {
  AiInsightsPanel,
  CollaborationBars,
  HeatMapFunnel,
  HeatMapTimeCharts,
  IntentDistribution,
  ListingEngagementTable,
  RecentActivityFeed,
  SimplePie,
} from "../components/HeatMapPanels";
import {
  GeographicPanel,
  PlatformActivityPanel,
  RealtorPerformancePanel,
  SearchTrendsPanel,
} from "../components/AdminExtraPanels";
import { useAdminHeatmap, useHeatmapFilters } from "../hooks/useHeatmapData";
import { exportHeatmapCsv, exportHeatmapPdf } from "../lib/exportAnalytics";
import { intensityColor } from "../lib/colorScale";

export default function AdminHeatMapPage() {
  const { filters, update, reset } = useHeatmapFilters({ datePreset: "last_30" });
  const { data, isLoading, isFetching } = useAdminHeatmap(filters);

  const onExportCsv = useCallback(() => {
    exportHeatmapCsv(data, "hapstr-admin-heatmap.csv");
    toast.success("CSV exported");
  }, [data]);

  const onExportPdf = useCallback(() => {
    exportHeatmapPdf(data, "HapSTR Platform Heat Map Analytics");
    toast.success("PDF print dialog opened");
  }, [data]);

  const activityPoints = data?.points || [];
  const intentPoints = (data?.points || []).filter((p) => p.intent_score != null);

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge className="gap-1 bg-orange-500/15 text-orange-700 hover:bg-orange-500/20 dark:text-orange-300">
              <Flame className="h-3 w-3" />
              Global Heat Map
            </Badge>
            <Badge variant="outline" className="gap-1 text-muted-foreground">
              <Shield className="h-3 w-3" />
              Full platform access
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <Globe2 className="h-3 w-3" />
              Anonymized buyers
            </Badge>
            {isFetching && !isLoading ? (
              <Badge variant="outline" className="text-[10px]">Refreshing…</Badge>
            ) : null}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Platform heat map analytics</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Event-driven buyer intelligence across all brokerages — geographic density, search trends, realtor performance, and AI insights. Built for millions of events.
          </p>
        </div>
      </header>

      <HeatMapFilters
        filters={filters}
        onChange={update}
        meta={data?.meta}
        scope="admin"
        onExportCsv={onExportCsv}
        onExportPdf={onExportPdf}
      />

      <HeatMapKpis kpis={data?.kpis} loading={isLoading} />

      {!isLoading && data ? (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">Platform Activity</h2>
            <PlatformActivityPanel dashboard={data} />
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Geographic Heat Map</h2>
                <p className="text-xs text-muted-foreground">Country · city · neighborhood activity density</p>
              </div>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-muted-foreground">
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full" style={{ background: intensityColor(0.15) }} /> Low</span>
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full" style={{ background: intensityColor(0.5) }} /> Med</span>
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full" style={{ background: intensityColor(0.9) }} /> High</span>
              </div>
            </div>
            <HeatMapCanvas points={activityPoints} height={460} mode="activity" />
            <p className="text-[11px] text-muted-foreground">
              {data.meta?.event_count?.toLocaleString()} platform events · buyer identities hashed · personal location history never exposed
            </p>
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            <GeographicPanel geography={data.geography} />
            <SearchTrendsPanel searchTrends={data.search_trends} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <AiInsightsPanel insights={data.ai_insights} />
            <SimplePie title="Traffic by platform" data={data.traffic} />
          </div>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">Listing Performance Heat Map</h2>
            <ListingEngagementTable listings={data.listings} />
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">Buyer Intent Heat Map</h2>
            <p className="text-xs text-muted-foreground">Where serious buyers concentrate · average AI score by area</p>
            <HeatMapCanvas points={intentPoints} height={360} mode="intent" />
            <IntentDistribution data={data.intent_distribution} />
          </section>

          <RealtorPerformancePanel rows={data.realtor_performance} />

          <div className="grid gap-4 xl:grid-cols-2">
            <CollaborationBars collaboration={data.collaboration} />
            <HeatMapTimeCharts time={data.time} />
          </div>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold tracking-tight">Conversion Heat Map</h2>
            <p className="text-xs text-muted-foreground">Search → Closed funnel · filterable by city, realtor, brokerage, listing</p>
            <HeatMapFunnel funnel={data.funnel} />
          </section>

          <RecentActivityFeed recent={data.recent} />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={reset}
              className="h-8 px-3 rounded-lg border border-border text-xs font-semibold hover:bg-secondary"
            >
              Reset filters
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
