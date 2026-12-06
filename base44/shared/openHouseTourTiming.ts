export function tourTiming(album, now = Date.now()) {
  const start = Date.parse(album.tour_started_at);
  if (!Number.isFinite(start)) return {};
  const deadline = start + 3600000;
  const explicitStop = Date.parse(album.tour_stopped_at);
  const end = Math.max(start, Math.min(deadline, Number.isFinite(explicitStop) ? explicitStop : now));
  return {
    tour_started_at: album.tour_started_at,
    tour_stopped_at: Number.isFinite(explicitStop) ? album.tour_stopped_at : null,
    tour_deadline_at: new Date(deadline).toISOString(),
    tour_duration_seconds: Math.floor((end - start) / 1000),
    tour_timer_running: !Number.isFinite(explicitStop) && now < deadline,
  };
}