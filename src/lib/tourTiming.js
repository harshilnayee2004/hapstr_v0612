export function getTourTiming(tour, now = Date.now()) {
  const start = Date.parse(tour?.tour_started_at);
  if (!Number.isFinite(start)) return null;
  const deadline = start + 3600000;
  const stop = Date.parse(tour.tour_stopped_at);
  return {
    seconds: Math.floor(Math.max(0, Math.min(Number.isFinite(stop) ? stop : now, deadline) - start) / 1000),
    stopped: Number.isFinite(stop) || now >= deadline,
  };
}

export function formatTourDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h ? String(h) : null, String(m).padStart(2, '0'), String(s).padStart(2, '0')].filter(Boolean).join(':');
}