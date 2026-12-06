import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  HandHelping,
  Inbox,
  User,
  CreditCard,
  Coins,
  Gift,
  Network,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  Plus,
  ChevronDown,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useVertical } from '@/lib/verticalContext';
import { listVerticals } from '@/lib/verticals';
import { getBalance } from '@/services/credits';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const PRIMARY_NAV = [
  {
    to: '/app/referrals',
    icon: HandHelping,
    label: 'I need help',
    hint: 'Send a referral',
    match: (path) => path.startsWith('/app/referrals') || path.startsWith('/app/find'),
  },
  {
    to: '/app/opportunities',
    icon: Inbox,
    label: 'I receive',
    hint: 'My opportunities',
    match: (path) => path.startsWith('/app/opportunities'),
  },
];

const PROFILE_LINKS = [
  { to: '/app/profile', icon: Settings, label: 'Settings' },
  { to: '/app/payments', icon: CreditCard, label: 'Payment' },
  { to: '/app/credits', icon: Coins, label: 'Credits' },
  { to: '/app/rewards', icon: Gift, label: 'Rewards' },
  { to: '/app/network', icon: Network, label: 'My Network' },
];

function profileSectionActive(pathname) {
  return (
    pathname.startsWith('/app/profile') ||
    pathname.startsWith('/app/payments') ||
    pathname.startsWith('/app/credits') ||
    pathname.startsWith('/app/rewards') ||
    pathname.startsWith('/app/network') ||
    pathname.startsWith('/app/analytics') ||
    pathname.startsWith('/app/transactions') ||
    pathname.startsWith('/app/agents')
  );
}

export function AppShell({ children }) {
  const { agent, logout, isAdmin, isDemo, demoPersona, switchDemoPersona, exitDemoToProduction } =
    useAuth();
  const { verticalSlug, setVerticalSlug } = useVertical();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(() => profileSectionActive(location.pathname));
  const [creditBalance, setCreditBalance] = useState(null);
  const verticals = listVerticals();
  const showVerticalSwitch = verticals.length > 1;

  const goProduction = () => {
    exitDemoToProduction();
    navigate('/login');
  };

  useEffect(() => {
    if (agent?.id) {
      getBalance(agent.id).then(setCreditBalance).catch(() => setCreditBalance(0));
    }
  }, [agent?.id, location.pathname]);

  useEffect(() => {
    if (profileSectionActive(location.pathname)) setProfileOpen(true);
  }, [location.pathname]);

  const personaLabel =
    demoPersona === 'referrer' ? 'Referrer' : demoPersona === 'receiver' ? 'Receiver' : demoPersona === 'admin' ? 'Admin' : 'Demo';

  const NavLinks = ({ onNavigate, compact = false }) => (
    <>
      {PRIMARY_NAV.map(({ to, icon: Icon, label, hint, match }) => {
        const active = match(location.pathname);
        return (
          <Link
            key={to}
            to={to}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 rounded-xl transition-colors',
              compact ? 'px-3 py-2.5' : 'px-3 py-2',
              active ? 'bg-teal/10 text-teal' : 'text-ink/65 hover:bg-ink/5 hover:text-ink'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="min-w-0">
              <span className={cn('block text-sm font-semibold leading-tight', active && 'text-teal')}>
                {label}
              </span>
              {!compact && (
                <span className="block text-[11px] text-ink/40 font-normal">{hint}</span>
              )}
            </span>
          </Link>
        );
      })}

      <div className="pt-1">
        <button
          type="button"
          onClick={() => setProfileOpen((v) => !v)}
          className={cn(
            'w-full flex items-center gap-3 rounded-xl px-3 py-2 transition-colors',
            profileSectionActive(location.pathname)
              ? 'bg-ink/5 text-ink'
              : 'text-ink/65 hover:bg-ink/5 hover:text-ink'
          )}
        >
          <User className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left text-sm font-semibold">Profile</span>
          <ChevronDown
            className={cn('h-4 w-4 text-ink/35 transition-transform', profileOpen && 'rotate-180')}
          />
        </button>
        {profileOpen && (
          <div className="mt-1 ml-3 pl-3 border-l border-ink/10 space-y-0.5">
            {PROFILE_LINKS.map(({ to, icon: Icon, label }) => (
              <Link
                key={to}
                to={to}
                onClick={onNavigate}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors',
                  location.pathname.startsWith(to)
                    ? 'bg-teal/10 text-teal font-medium'
                    : 'text-ink/55 hover:bg-ink/5 hover:text-ink'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
                {label === 'Credits' && creditBalance != null && (
                  <span className="ml-auto text-teal font-bold tabular-nums text-xs">{creditBalance}</span>
                )}
              </Link>
            ))}
            {isAdmin && (
              <Link
                to="/app/admin"
                onClick={onNavigate}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm',
                  location.pathname.startsWith('/app/admin')
                    ? 'bg-teal/10 text-teal font-medium'
                    : 'text-ink/55 hover:bg-ink/5'
                )}
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-soft flex flex-col">
      {isDemo ? (
        <div className="bg-amber/15 border-b border-amber/25 text-ink text-center text-xs sm:text-sm px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>
            <span className="font-semibold text-amber">Demo · {personaLabel}</span>
            <span className="text-ink/70"> — nothing is saved to the backend.</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => switchDemoPersona('referrer')}
              className={cn(
                'px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors',
                demoPersona === 'referrer'
                  ? 'bg-teal text-paper border-teal'
                  : 'border-ink/15 text-ink/70 hover:border-teal/40 hover:text-teal'
              )}
            >
              Referrer
            </button>
            <button
              type="button"
              onClick={() => switchDemoPersona('receiver')}
              className={cn(
                'px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors',
                demoPersona === 'receiver'
                  ? 'bg-teal text-paper border-teal'
                  : 'border-ink/15 text-ink/70 hover:border-teal/40 hover:text-teal'
              )}
            >
              Receiver
            </button>
            <button
              type="button"
              onClick={() => switchDemoPersona('admin')}
              className={cn(
                'px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors',
                demoPersona === 'admin'
                  ? 'bg-teal text-paper border-teal'
                  : 'border-ink/15 text-ink/70 hover:border-teal/40 hover:text-teal'
              )}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={goProduction}
              className="ml-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border border-ink/20 bg-paper text-ink hover:border-teal hover:text-teal transition-colors"
            >
              Switch to production
            </button>
          </span>
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-ink/8 bg-paper/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 md:px-6 h-14 flex items-center gap-4">
          <Link to="/app" className="font-display text-lg font-bold tracking-tight text-ink shrink-0">
            Referral<span className="text-teal">Platform</span>
          </Link>

          {showVerticalSwitch && (
            <div className="hidden md:flex items-center gap-1 ml-1 border border-ink/8 rounded-lg p-0.5">
              {verticals.map((v) => (
                <button
                  key={v.slug}
                  type="button"
                  onClick={() => setVerticalSlug(v.slug)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wide uppercase transition-colors',
                    verticalSlug === v.slug
                      ? 'bg-teal text-paper'
                      : 'text-ink/50 hover:text-ink hover:bg-ink/5'
                  )}
                >
                  {v.name}
                </button>
              ))}
            </div>
          )}

          <nav className="hidden lg:flex items-center gap-1 flex-1 ml-4">
            {PRIMARY_NAV.map(({ to, label, match }) => (
              <Link
                key={to}
                to={to}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors',
                  match(location.pathname)
                    ? 'bg-teal/10 text-teal'
                    : 'text-ink/55 hover:text-ink hover:bg-ink/[0.03]'
                )}
              >
                {label}
              </Link>
            ))}
            <div className="relative ml-1">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1 transition-colors',
                  profileSectionActive(location.pathname)
                    ? 'bg-ink/5 text-ink'
                    : 'text-ink/55 hover:text-ink hover:bg-ink/[0.03]'
                )}
              >
                Profile
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', profileOpen && 'rotate-180')} />
              </button>
              {profileOpen && (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 z-40 cursor-default"
                    aria-label="Close profile menu"
                    onClick={() => setProfileOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-1 z-50 w-52 rounded-xl border border-ink/10 bg-paper shadow-lg p-1.5">
                    {PROFILE_LINKS.map(({ to, icon: Icon, label }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setProfileOpen(false)}
                        className={cn(
                          'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm',
                          location.pathname.startsWith(to)
                            ? 'bg-teal/10 text-teal font-medium'
                            : 'text-ink/70 hover:bg-ink/5'
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </Link>
                    ))}
                    {isAdmin && (
                      <Link
                        to="/app/admin"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink/70 hover:bg-ink/5"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        Admin
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-2 ml-auto">
            <Link to="/app/referrals/new" className="hidden sm:block">
              <Button variant="teal" size="sm" className="gap-1.5 h-8 text-xs">
                <Plus className="h-3.5 w-3.5" /> New referral
              </Button>
            </Link>
            <button
              type="button"
              onClick={logout}
              className="hidden md:inline-flex p-1.5 rounded-md text-ink/40 hover:text-ink hover:bg-ink/5"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="lg:hidden p-2 rounded-md text-ink hover:bg-ink/5"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 right-0 w-[300px] bg-paper shadow-2xl flex flex-col animate-slide-in">
            <div className="flex items-center justify-between p-4 border-b border-ink/8">
              <div>
                <p className="font-display font-bold text-ink">{agent?.full_name || 'Menu'}</p>
                <p className="text-xs text-ink/45">{agent?.brokerage || 'Referral Platform'}</p>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)}>
                <X className="h-5 w-5 text-ink/60" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              <NavLinks compact onNavigate={() => setMobileOpen(false)} />
            </nav>
            <div className="p-4 border-t border-ink/8 space-y-3">
              <Link to="/app/referrals/new" onClick={() => setMobileOpen(false)}>
                <Button variant="teal" className="w-full gap-2">
                  <Plus className="h-4 w-4" /> New referral
                </Button>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-2 text-sm text-ink/50 hover:text-ink w-full"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 md:px-6 py-6 md:py-8">{children}</main>
    </div>
  );
}

export function PublicNav() {
  return (
    <nav className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-6 py-5 md:px-10">
      <Link to="/" className="font-display text-xl md:text-2xl font-bold text-paper tracking-tight">
        Referral<span className="text-teal-light">Platform</span>
      </Link>
      <div className="flex items-center gap-2 md:gap-3">
        <Link
          to="/demo"
          className="text-sm border border-paper/30 text-paper px-3 py-2 rounded-lg hover:bg-paper/10 transition-colors font-medium"
        >
          Try demo — no sign-in
        </Link>
        <Link to="/login" className="hidden sm:inline text-sm text-paper/80 hover:text-paper transition-colors px-3 py-2">
          Sign in
        </Link>
        <Link
          to="/register"
          className="text-sm bg-teal text-paper px-4 py-2 rounded-lg hover:bg-teal/90 transition-colors font-medium shadow-sm"
        >
          Get started
        </Link>
      </div>
    </nav>
  );
}
