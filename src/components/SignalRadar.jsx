import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, Radar } from "recharts";

export default function SignalRadar({ property }) {
  const data = [
    { signal: "Occupancy", value: property.occupancy_score || 0 },
    { signal: "Maintenance", value: property.maintenance_score || 0 },
    { signal: "Distress", value: property.distress_score || 0 },
    { signal: "Transition", value: property.transition_score || 0 },
    { signal: "Preparation", value: property.seller_preparation_score || 0 },
    { signal: "Neighborhood", value: property.neighborhood_score || 0 },
  ];

  return (
    <ResponsiveContainer width="100%" height={280}>
      <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%">
        <PolarGrid stroke="hsl(222, 30%, 18%)" />
        <PolarAngleAxis
          dataKey="signal"
          tick={{ fill: "hsl(215, 20%, 55%)", fontSize: 11, fontFamily: "var(--font-body)" }}
        />
        <Radar
          dataKey="value"
          stroke="hsl(168, 84%, 45%)"
          fill="hsl(168, 84%, 45%)"
          fillOpacity={0.2}
          strokeWidth={2}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}