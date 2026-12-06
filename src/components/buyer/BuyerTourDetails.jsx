import { useEffect, useState } from 'react';
import { getTourTiming, formatTourDuration } from '@/lib/tourTiming';

function formatDate(value) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString([], {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  });
}

export default function BuyerTourDetails({ lead, className = '' }) {
  const [now, setNow] = useState(Date.now());
  const timing = getTourTiming(lead, now);
  useEffect(() => {
    if (!timing || timing.stopped) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [lead?.id, Boolean(timing), timing?.stopped]);
  const details = [
    { label: 'First tour', value: formatDate(lead?.first_visit_at) },
    { label: 'Last login', value: formatDate(lead?.last_qr_scan_at), note: 'Latest QR scan, no sign-in required.' },
    { label: 'Time at open house', value: timing ? `${formatTourDuration(timing.seconds)}${timing.stopped ? '' : ' · In progress'}` : 'Not recorded', note: 'From QR scan until stopping or leaving the tour, up to one hour.' },
  ];
  return (
    <dl className={`flex flex-wrap gap-x-6 gap-y-3 ${className}`}>
      {details.map(({ label, value, note }) => (
        <div key={label} title={note}>
          <dt className="text-[10px] font-medium text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-xs font-semibold text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}