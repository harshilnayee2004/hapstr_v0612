import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, DoorOpen, Loader2, MapPin, Plus } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { useAuth } from '@/lib/AuthContext';
import { buyerDashboardLoginHref, listOpenHouseTours, listPlannedVisits, moveTourBackToCollect } from '@/lib/openHouseBuyer';
import { openHousePath } from '@/lib/openHouseNavigation';
import { DEMO_OPEN_HOUSE_PATH, trackOpenHouseCtaClick } from '@/lib/openHouseCtaTracking';
import FolderMessageButton from '@/components/openhouse/FolderMessageButton';
import FolderShareTools from '@/components/openhouse/FolderShareTools';
import FolderSignInPrompt from '@/components/openhouse/FolderSignInPrompt';
import PlannedVisitCard from '@/components/buyer/PlannedVisitCard';
import { useToast } from '@/components/ui/use-toast';

export default function BuyerOpenHouses() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const focus = searchParams.get('focus');
  const [tours, setTours] = useState([]);
  const [planned, setPlanned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [movingToken, setMovingToken] = useState(null);
  const [promptTourId, setPromptTourId] = useState(null);

  const goStartOpenHouse = () => {
    trackOpenHouseCtaClick('buyer_open_houses');
    navigate(DEMO_OPEN_HOUSE_PATH);
  };

  const handleCancelPlan = async (visit) => {
    if (!visit.open_house_token) return;
    setMovingToken(visit.open_house_token);
    try {
      const ok = await moveTourBackToCollect(isAuthenticated ? user : null, visit.open_house_token);
      if (ok) {
        setPlanned((prev) => prev.filter((v) => v.open_house_token !== visit.open_house_token));
        toast({ title: 'Plan cancelled', description: 'The listing is back in your shortlist.' });
      } else {
        toast({ title: 'Nothing to cancel', description: 'No linked collected listing was found.', variant: 'destructive' });
      }
    } finally {
      setMovingToken(null);
    }
  };

  const handleMoveBack = async (tour) => {
    if (!tour.open_house_token) return;
    setMovingToken(tour.open_house_token);
    try {
      const ok = await moveTourBackToCollect(isAuthenticated ? user : null, tour.open_house_token);
      if (ok) {
        setTours((prev) => prev.filter((t) => t.open_house_token !== tour.open_house_token));
        toast({
          title: 'Moved back to Collect',
          description: 'The listing is back in your shortlist.',
        });
      } else {
        toast({
          title: 'Nothing to move',
          description: 'No linked collected listing was found.',
          variant: 'destructive',
        });
      }
    } finally {
      setMovingToken(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [rows, plannedRows] = await Promise.all([
          listOpenHouseTours(isAuthenticated ? user : null),
          listPlannedVisits(isAuthenticated ? user : null),
        ]);
        if (!cancelled) {
          setTours(rows);
          setPlanned(plannedRows);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [user?.id, user?.email, isAuthenticated]);

  useEffect(() => {
    if (!focus || loading) return;
    const el = document.getElementById(`tour-${focus}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focus, loading, tours]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Open houses</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Save homes you are going to attend, and keep ones you already attended — with photos and notes.
          </p>
        </div>
        {!loading && (tours.length > 0 || planned.length > 0) ? (
          <button
            type="button"
            onClick={goStartOpenHouse}
            className="inline-flex min-h-11 items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 shrink-0"
          >
            <Plus className="w-4 h-4" />
            New open house
          </button>
        ) : null}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4" role="status" aria-label="Loading open houses">
          {[0, 1].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl border border-border/60 bg-secondary/30" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {planned.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Going to attend</h2>
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {planned.map((visit) => (
                  <PlannedVisitCard
                    key={visit.id}
                    visit={visit}
                    onCancel={handleCancelPlan}
                    cancelling={movingToken}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className="space-y-3">
            {planned.length > 0 ? (
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Attended</h2>
            ) : null}
            {tours.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 bg-secondary/10 py-14 text-center">
                <DoorOpen className="w-8 h-8 mx-auto text-muted-foreground/50 mb-3" />
                <p className="text-sm font-medium text-foreground">No open houses yet</p>
                <p className="text-sm text-slate-600 mt-1 max-w-sm mx-auto">
                  Scan a QR code, upload a flyer, or start capturing.
                </p>
                {planned.length === 0 ? (
                  <button
                    type="button"
                    onClick={goStartOpenHouse}
                    className="inline-flex mt-4 min-h-12 items-center gap-2 px-5 py-2 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90"
                  >
                    <Plus className="w-4 h-4" />
                    Start open house
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {tours.map((tour) => {
            const path = openHousePath(tour.open_house_token);
            const focused = focus && focus === tour.open_house_token;
            return (
              <div
                key={tour.id}
                id={`tour-${tour.open_house_token}`}
                className={`rounded-2xl border bg-card overflow-hidden flex flex-col ${
                  focused ? 'border-primary shadow-md' : 'border-border/60'
                }`}
              >
                <div className="h-36 bg-secondary overflow-hidden">
                  {tour.thumbnail_url ? (
                    <img src={tour.thumbnail_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#F6F1EA]">
                      <HapstrLogo height={36} variant="ink" />
                    </div>
                  )}
                </div>
                <div className="p-4 flex flex-col flex-1 gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{tour.title}</p>
                    {tour.address ? (
                      <p className="text-xs text-muted-foreground truncate mt-0.5 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {tour.address}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {tour.visit_count || 1} visit{(tour.visit_count || 1) !== 1 ? 's' : ''}
                    {tour.last_visited_at
                      ? ` · last ${new Date(tour.last_visited_at).toLocaleDateString()}`
                      : ''}
                  </p>
                  <FolderMessageButton tour={tour} />
                  {tour.album_access_token ? (
                    <>
                      {promptTourId === tour.id && !isAuthenticated ? (
                        <FolderSignInPrompt
                          href={buyerDashboardLoginHref({ redirectOpenHouseToken: tour.open_house_token })}
                          onDismiss={() => setPromptTourId(null)}
                        />
                      ) : null}
                      <FolderShareTools
                        albumToken={tour.album_access_token}
                        title={tour.title}
                        isAuthenticated={isAuthenticated}
                        onNeedSignIn={() => setPromptTourId(tour.id)}
                        tone="card"
                      />
                    </>
                  ) : null}
                  <div className="mt-auto flex gap-2">
                    {path ? (
                      <Link
                        to={path}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90"
                      >
                        <DoorOpen className="w-3.5 h-3.5" />
                        Open house wall
                      </Link>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleMoveBack(tour)}
                    disabled={movingToken === tour.open_house_token}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors disabled:opacity-60"
                  >
                    {movingToken === tour.open_house_token ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowLeft className="w-3.5 h-3.5" />
                    )}
                    Move back to Collect
                  </button>
                </div>
              </div>
            );
          })}
              </div>
            )}
          </section>
        </div>
      )}

    </div>
  );
}