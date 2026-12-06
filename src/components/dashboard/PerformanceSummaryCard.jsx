import ImpactBanner from "./ImpactBanner";
import ImpactWorkflowCard from "./ImpactWorkflowCard";
import ConversionJourneyBar from "./ConversionJourneyBar";
import TipBanner from "./TipBanner";

export default function PerformanceSummaryCard({ metrics }) {
  return (
    <div
      className="space-y-4 rounded-3xl p-4 md:p-5 border border-black/[0.05] bg-white shadow-sm shadow-black/[0.03]"
    >
      <ImpactBanner dealsClosed={metrics.dealsClosed} />
      <ImpactWorkflowCard metrics={metrics} />
      <ConversionJourneyBar metrics={metrics} />
      <TipBanner />
    </div>
  );
}
