import { Link } from 'react-router-dom';
import { CalendarClock, DoorOpen, Loader2, MapPin, X } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { openHousePath } from '@/lib/openHouseNavigation';

function formatDateLabel(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function PlannedVisitCard({ visit, onCancel, cancelling }) {
  const path = openHousePath(visit.open_house_token);
  const thumbnail = visit.image_url || visit.thumbnail_url;
  const plannedDate = visit.planned_date || visit.open_house_events?.[0]?.date;

  return (
    <div className="rounded-2xl border border-primary/40 bg-card overflow-hidden flex flex-col">
      <div className="h-32 bg-secondary overflow-hidden relative">
        {thumbnail ? (
          <img src={thumbnail} alt="" className="w-full h-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#F6F1EA]">
            <HapstrLogo height={36} variant="ink" />
          </div>
        )}
        <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary text-white text-[10px] font-semibold">
          <CalendarClock className="w-3 h-3" /> Planned
        </span>
      </div>
      <div className="p-4 flex flex-col flex-1 gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{visit.title}</p>
          {visit.address ? (
            <p className="text-xs text-muted-foreground truncate mt-0.5 inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{visit.address}</span>
            </p>
          ) : null}
        </div>
        {plannedDate ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-semibold w-fit">
            <CalendarClock className="w-3 h-3" /> Planned for {formatDateLabel(plannedDate)}
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">Planned — ready to tour on-site</span>
        )}
        <div className="mt-auto flex flex-col gap-2">
          {path ? (
            <Link
              to={path}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              Start on-site tour
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => onCancel(visit)}
            disabled={cancelling === visit.open_house_token}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors disabled:opacity-60"
          >
            {cancelling === visit.open_house_token ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <X className="w-3.5 h-3.5" />
            )}
            Cancel plan
          </button>
        </div>
      </div>
    </div>
  );
}