/**
 * Intent-score chip colours. Backgrounds are the 700 shades so the white number on
 * them passes WCAG AA (4.5:1); `text` is for tinted text on light surfaces.
 */
export function getIntentScoreStyles(score) {
  const s = Number(score) || 0;
  if (s >= 80) return { bg: "bg-red-700", ring: "ring-red-700/30", text: "text-red-700" };
  if (s >= 60) return { bg: "bg-orange-700", ring: "ring-orange-700/30", text: "text-orange-700" };
  if (s >= 40) return { bg: "bg-amber-700", ring: "ring-amber-700/30", text: "text-amber-700" };
  return { bg: "bg-emerald-700", ring: "ring-emerald-700/30", text: "text-emerald-700" };
}
