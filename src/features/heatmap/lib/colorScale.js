/** Color ramps for heat intensity and AI intent scores. */

export function intensityColor(score01) {
  const t = Math.max(0, Math.min(1, score01));
  if (t < 0.33) return '#3b82f6'; // blue — low
  if (t < 0.66) return '#eab308'; // yellow — medium
  return '#ef4444'; // red — high
}

/** Intent score 1–9 → blue → green → yellow → orange → red */
export function intentColor(score) {
  const s = Number(score) || 1;
  if (s <= 2) return '#3b82f6';
  if (s <= 4) return '#22c55e';
  if (s <= 6) return '#eab308';
  if (s <= 7) return '#f97316';
  return '#ef4444';
}

export function intensityLabel(score01) {
  if (score01 < 0.33) return 'Low';
  if (score01 < 0.66) return 'Medium';
  return 'High';
}

export function radiusForWeight(weight, maxWeight, zoom = 11) {
  const base = 18 + (zoom - 8) * 2;
  const ratio = maxWeight > 0 ? weight / maxWeight : 0.2;
  return Math.max(10, Math.min(48, base * (0.35 + ratio * 0.9)));
}
