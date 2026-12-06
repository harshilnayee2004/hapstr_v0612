import { useEffect, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Home, Building2, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';
import { PORTALS, portalDestination, savePortalPreference } from '@/lib/portalPreference';
import { realtorNeedsFirstListing } from '@/lib/realtorPortalData';
import { ADMIN_HOME_PATH, isPlatformAdmin } from '@/lib/adminAuth';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';

const OPTIONS = [
  {
    id: 'buyer',
    icon: Home,
    title: PORTALS.buyer.label,
    description: PORTALS.buyer.description,
    accent: 'from-primary/15 to-primary/5 border-primary/25 hover:border-primary/50',
  },
  {
    id: 'realtor',
    icon: Building2,
    title: PORTALS.realtor.label,
    description: PORTALS.realtor.description,
    accent: 'from-violet-500/10 to-violet-500/5 border-violet-500/20 hover:border-violet-500/40',
  },
];

export default function ChoosePortal() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    if (user) {
      document.title = 'Choose your portal';
    }
  }, [user]);

  if (isLoadingAuth || !authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (isPlatformAdmin(user)) {
    return <Navigate to={ADMIN_HOME_PATH} replace />;
  }

  const handleChoose = async (portalId) => {
    if (navigating) return;
    setNavigating(true);
    track('portal_selected', { portal: portalId });
    savePortalPreference(user, portalId);

    let openUpload = false;
    if (portalId === 'realtor' && user?.id) {
      try {
        const showcases = await base44.entities.Showcase.filter(
          { created_by_id: user.id },
          '-created_date',
          100,
        );
        openUpload = realtorNeedsFirstListing(showcases);
      } catch {
        openUpload = true;
      }
    }

    const dest = portalDestination(portalId, { openUpload });
    if (typeof dest === 'string') {
      navigate(dest, { replace: true });
      return;
    }
    navigate(dest.pathname, { replace: true, state: dest.state });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-10">
          <div className="flex justify-center mb-5">
            <HapstrLogo height={40} variant="pink" to={HAPSTR_HOME_PATH} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Welcome</h1>
          <p className="text-muted-foreground mt-2 max-w-md mx-auto">
            How are you using the platform today? You can switch portals anytime from your dashboard.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {OPTIONS.map(({ id, icon: Icon, title, description, accent }) => (
            <button
              key={id}
              type="button"
              disabled={navigating}
              onClick={() => handleChoose(id)}
              className={`rounded-2xl border bg-gradient-to-br ${accent} bg-card p-6 text-left transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60`}
            >
              <div className="w-12 h-12 rounded-xl bg-background/80 border border-border/60 flex items-center justify-center mb-4">
                <Icon className={`w-6 h-6 ${id === 'buyer' ? 'text-sky-300' : 'text-violet-400'}`} />
              </div>
              <p className="text-lg font-bold text-foreground">{title}</p>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{description}</p>
              {/* Daisy fix: CTA was text-primary (near-black) on the dark card, so it was invisible. */}
              <span className="mt-4 inline-flex min-h-[36px] items-center rounded-full bg-white px-4 text-[13px] font-semibold text-slate-900">
                {navigating ? 'Opening…' : `Continue as ${title} →`}
              </span>
            </button>
          ))}
        </div>

        {user?.full_name && (
          <p className="text-center text-xs text-muted-foreground mt-8">
            Signed in as {user.full_name || user.email}
          </p>
        )}
      </div>
    </div>
  );
}
