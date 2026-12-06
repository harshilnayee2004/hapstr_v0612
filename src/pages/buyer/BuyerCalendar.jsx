import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Clock, ExternalLink, Link as LinkIcon, Loader2, MapPin, Phone, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listOpenHouseCalendarEvents, deleteOpenHouseEvent } from '@/lib/buyerCalendar';
import { formatTime } from '@/lib/openHouseEvents';

function formatDateLabel(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export default function BuyerCalendar() {
  const [events, setEvents] = useState(null);

  const load = useCallback(async () => {
    try {
      const rows = await listOpenHouseCalendarEvents();
      setEvents(Array.isArray(rows) ? rows : []);
    } catch {
      setEvents([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id) => {
    setEvents((prev) => (prev || []).filter((e) => e.id !== id));
    try { await deleteOpenHouseEvent(id); } catch { /* ignore */ }
  };

  const loading = events === null;
  const today = new Date().toISOString().slice(0, 10);
  const sorted = (events || []).slice().sort((a, b) => String(a.open_house_date || '').localeCompare(String(b.open_house_date || '')));
  const upcoming = sorted.filter((e) => String(e.open_house_date || '') >= today);
  const past = sorted.filter((e) => String(e.open_house_date || '') < today);

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <CalendarDays className="w-6 h-6 text-primary" />
          Calendar
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Open house dates you saved from your shortlist. Tap a date on any collected listing to add it here.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
      ) : sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 bg-secondary/10 py-14 text-center">
          <CalendarDays className="w-8 h-8 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">No open houses saved yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Collect a listing and tap one of its open house dates to save it here.
          </p>
          <Link to="/my-properties/collect" className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary text-white text-xs font-semibold px-4 py-2 hover:bg-primary/90 transition-colors">
            <LinkIcon className="w-3.5 h-3.5" /> Go to Collect
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {upcoming.length > 0 ? (
            <EventGroup title="Upcoming" events={upcoming} onDelete={handleDelete} />
          ) : null}
          {past.length > 0 ? (
            <EventGroup title="Past" events={past} onDelete={handleDelete} muted />
          ) : null}
        </div>
      )}
    </div>
  );
}

function EventGroup({ title, events, onDelete, muted }) {
  return (
    <div className="space-y-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="space-y-2.5">
        {events.map((ev) => (
          <div key={ev.id} className={`rounded-2xl border border-border/60 bg-card p-4 ${muted ? 'opacity-70' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">{ev.listing_title}</p>
                {ev.listing_address ? (
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 shrink-0" /> <span className="truncate">{ev.listing_address}</span>
                  </p>
                ) : null}
              </div>
              <button type="button" onClick={() => onDelete(ev.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0" title="Remove">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary font-semibold">
                <CalendarDays className="w-3 h-3" /> {formatDateLabel(ev.open_house_date)}
              </span>
              {(ev.start_time || ev.end_time) ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-foreground">
                  <Clock className="w-3 h-3" /> {formatTime(ev.start_time)}{ev.end_time ? `–${formatTime(ev.end_time)}` : ''}
                </span>
              ) : null}
              {ev.summary ? <span className="px-2.5 py-1 rounded-full bg-secondary text-muted-foreground">{ev.summary}</span> : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {ev.realtor_phone ? (
                <a href={`sms:${String(ev.realtor_phone).replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-secondary/20 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary/40 transition-colors">
                  <Phone className="w-3.5 h-3.5" /> Text agent
                </a>
              ) : null}
              {ev.listing_url ? (
                <a href={ev.listing_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-secondary/20 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary/40 transition-colors">
                  <ExternalLink className="w-3.5 h-3.5" /> Source
                </a>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}