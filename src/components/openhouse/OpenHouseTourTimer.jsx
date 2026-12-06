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
      className="mb-4 flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-[#E4DCD2] bg-white px-4 py-2 text-[#1A1A2E] shadow-[0_1px_2px_rgba(26,26,46,0.06)] transition-colors duration-200 ease-out hover:bg-[#FFFDF9] disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] motion-reduce:transition-none">
      <span className="inline-flex items-center gap-2 text-xs font-semibold">
        <Timer className="h-4 w-4 text-[#1A1A2E]" aria-hidden="true" />
        Tour time
      </span>
      <span className="inline-flex items-center gap-3">
        <span className="text-base font-bold tabular-nums">{time}</span>
        <span className="text-xs text-[#6F6A63]">{stopped ? 'Stopped' : 'Tap to stop'}</span>
      </span>
    </button>
  );
}