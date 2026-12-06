import { useRef } from 'react';
import { Timer } from 'lucide-react';
import useTourTimer from '@/hooks/useTourTimer';
import { formatTourDuration } from '@/lib/tourTiming';

export default function OpenHouseTourTimer({ tour, accessToken }) {
  const localTour = useRef({ tour_started_at: new Date().toISOString(), can_manage_timer: true });
  const { timing, stop } = useTourTimer(tour || localTour.current, accessToken);
  if (!timing || (tour && !tour.can_manage_timer)) return null;
  const { stopped, seconds } = timing;
  const time = formatTourDuration(seconds);

  return (
    <button type="button" onClick={stop} disabled={stopped}
      aria-label={stopped ? `Tour timer stopped at ${time}` : `Tour time ${time}. Tap to stop timer`}
      className="mb-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-secondary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="inline-flex items-center gap-2 text-xs font-medium">
        <Timer className="h-4 w-4 text-primary" aria-hidden="true" />
        Tour time
      </span>
      <span className="inline-flex items-center gap-3">
        <span className="text-base font-semibold tabular-nums">{time}</span>
        <span className="text-xs text-muted-foreground">{stopped ? 'Stopped' : 'Tap to stop'}</span>
      </span>
    </button>
  );
}