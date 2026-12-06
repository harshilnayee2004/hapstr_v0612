export function formatTime(t) {
  if (!t) return '';
  const m = String(t).match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return String(t);
  let h = Number(m[1]);
  const min = m[2];
  const ap = h >= 12 ? 'PM' : 'AM';
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${min} ${ap}`;
}

export function formatEventChip(ev) {
  if (!ev) return 'Open house';
  if (ev.date) {
    const d = new Date(`${ev.date}T00:00:00`);
    const datePart = Number.isNaN(d.getTime()) ? ev.date : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const timePart = ev.start_time || ev.end_time
      ? ` · ${formatTime(ev.start_time)}${ev.end_time ? `–${formatTime(ev.end_time)}` : ''}`
      : '';
    return `${datePart}${timePart}`;
  }
  return ev.summary || 'Open house';
}