import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { intentColor } from "../lib/colorScale";

export function GeographicPanel({ geography = [] }) {
  return (
    <Card className="border-border/70 bg-card/80">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Geographic Heat Map</CardTitle>
        <p className="text-xs text-muted-foreground">Activity by city · country · neighborhood density</p>
      </CardHeader>
      <CardContent className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={geography.slice(0, 8)} layout="vertical" margin={{ left: 12, right: 12 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis type="number" tick={{ fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="value" fill="#f97316" radius={[0, 6, 6, 0]} name="Events" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function SearchTrendsPanel({ searchTrends = [] }) {
  return (
    <Card className="border-border/70 bg-card/80">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Search Trend Heat Map</CardTitle>
        <p className="text-xs text-muted-foreground">AI search query popularity by geography</p>
      </CardHeader>
      <CardContent className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={searchTrends}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={60} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="value" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Searches" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function RealtorPerformancePanel({ rows = [] }) {
  return (
    <Card className="border-border/70 bg-card/80">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Realtor Performance Heat Map</CardTitle>
        <p className="text-xs text-muted-foreground">Ranked by brokerage activity · intent · conversions</p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Realtor</TableHead>
              <TableHead>Brokerage</TableHead>
              <TableHead className="text-right">Listings</TableHead>
              <TableHead className="text-right">Buyer Events</TableHead>
              <TableHead className="text-right">Avg Intent</TableHead>
              <TableHead className="text-right">Showings</TableHead>
              <TableHead className="text-right">Conversions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="text-muted-foreground">{r.brokerage_id}</TableCell>
                <TableCell className="text-right tabular-nums">{r.listings}</TableCell>
                <TableCell className="text-right tabular-nums">{r.buyer_events}</TableCell>
                <TableCell className="text-right">
                  <span
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ background: intentColor(r.avg_intent) }}
                  >
                    {r.avg_intent}
                  </span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{r.showings}</TableCell>
                <TableCell className="text-right tabular-nums">{r.conversions}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function PlatformActivityPanel({ dashboard }) {
  const geo = dashboard?.geography || [];
  const totalEvents = dashboard?.meta?.event_count || geo.reduce((s, g) => s + g.value, 0);
  const cards = [
    { label: "Total platform events", value: totalEvents.toLocaleString() },
    { label: "Buyer density cities", value: geo.length },
    { label: "Daily active (est.)", value: dashboard?.kpis?.total_buyers ?? 0 },
    { label: "Monthly active (est.)", value: Math.round((dashboard?.kpis?.total_buyers || 0) * 3.4) },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => (
        <Card key={c.label} className="border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{c.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
