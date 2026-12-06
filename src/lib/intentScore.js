export function getIntentScoreStyles(score) {
  const s = Number(score) || 0;
  if (s >= 80) return { bg: "bg-red-500", ring: "ring-red-500/40", text: "text-red-400" };
  if (s >= 60) return { bg: "bg-orange-500", ring: "ring-orange-500/40", text: "text-orange-400" };
  if (s >= 40) return { bg: "bg-yellow-500", ring: "ring-yellow-500/40", text: "text-yellow-400" };
  return { bg: "bg-emerald-500", ring: "ring-emerald-500/40", text: "text-emerald-400" };
}
