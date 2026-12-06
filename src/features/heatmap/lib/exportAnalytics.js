/** Client-side CSV / printable PDF export for heat map analytics. */

function escapeCsv(value) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportHeatmapCsv(dashboard, filename = "hapstr-heatmap-analytics.csv") {
  if (!dashboard) return;

  const lines = [];
  lines.push(["Section", "Metric", "Value"].map(escapeCsv).join(","));

  const k = dashboard.kpis || {};
  Object.entries({
    "Total Buyers": k.total_buyers,
    "Active Realtors": k.active_realtors,
    Listings: k.listings,
    Visits: k.visits,
    "AI Intent": k.ai_intent,
    "Showing Requests": k.showing_requests,
    "Conversion Rate %": k.conversion_rate,
  }).forEach(([metric, value]) => {
    lines.push(["KPI", metric, value ?? ""].map(escapeCsv).join(","));
  });

  (dashboard.funnel || []).forEach((row) => {
    lines.push(["Funnel", row.stage, `${row.value} (${row.conversion}%)`].map(escapeCsv).join(","));
  });

  (dashboard.listings || []).forEach((row) => {
    lines.push(
      ["Listing", `${row.city} ${row.property_type}`, `score=${row.engagement_score}; views=${row.views}`].map(escapeCsv).join(",")
    );
  });

  (dashboard.geography || []).forEach((row) => {
    lines.push(["Geographic", row.name, row.value].map(escapeCsv).join(","));
  });

  (dashboard.search_trends || []).forEach((row) => {
    lines.push(["Search Trend", row.name, row.value].map(escapeCsv).join(","));
  });

  (dashboard.realtor_performance || []).forEach((row) => {
    lines.push(
      ["Realtor Performance", row.name, `listings=${row.listings}; buyers=${row.buyer_events}; conversions=${row.conversions}`].map(escapeCsv).join(",")
    );
  });

  (dashboard.ai_insights || []).forEach((text) => {
    lines.push(["AI Insight", "", text].map(escapeCsv).join(","));
  });

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportHeatmapPdf(dashboard, title = "HapSTR Heat Map Analytics") {
  if (!dashboard || typeof window === "undefined") return;

  const k = dashboard.kpis || {};
  const rows = [
    ["Total Buyers", k.total_buyers],
    ["Active Realtors", k.active_realtors],
    ["Listings", k.listings],
    ["Visits", k.visits],
    ["AI Intent", k.ai_intent],
    ["Showing Requests", k.showing_requests],
    ["Conversion Rate", `${k.conversion_rate ?? 0}%`],
  ];

  const insights = (dashboard.ai_insights || [])
    .map((text) => `<li>${text}</li>`)
    .join("");

  const funnel = (dashboard.funnel || [])
    .map((f) => `<tr><td>${f.stage}</td><td>${f.value}</td><td>${f.conversion}%</td></tr>`)
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; padding: 32px; color: #111; }
    h1 { font-size: 22px; margin: 0 0 8px; }
    .meta { color: #666; font-size: 12px; margin-bottom: 24px; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0 28px; }
    th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: left; font-size: 13px; }
    th { background: #f5f5f5; }
    ul { padding-left: 18px; }
    li { margin-bottom: 8px; font-size: 13px; line-height: 1.45; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div class="meta">Generated ${new Date().toLocaleString()} · Buyer identities anonymized (GDPR / CCPA / PIPEDA)</div>
  <h2>KPI Summary</h2>
  <table>
    <thead><tr><th>Metric</th><th>Value</th></tr></thead>
    <tbody>
      ${rows.map(([m, v]) => `<tr><td>${m}</td><td>${v ?? "—"}</td></tr>`).join("")}
    </tbody>
  </table>
  <h2>Buyer Journey Funnel</h2>
  <table>
    <thead><tr><th>Stage</th><th>Count</th><th>Conversion %</th></tr></thead>
    <tbody>${funnel}</tbody>
  </table>
  <h2>AI Insights</h2>
  <ul>${insights || "<li>No insights for this range.</li>"}</ul>
</body>
</html>`;

  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 300);
}
