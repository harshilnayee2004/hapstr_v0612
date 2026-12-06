import { Link } from 'react-router-dom';
import { Brain, User, DoorOpen, Home } from 'lucide-react';
import BuyerProfileMenu from '@/components/showcase/BuyerProfileMenu';
import LanguageToggle from '@/components/LanguageToggle';

const OPEN_HOUSE_TOKEN = '1cb0d072c4bb45fb';

const LOGO =
  'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/a8c56d077_HapSTR_Reverselogo_250120.png';

const TABS = [
  { id: 'think', label: 'Post-Showing Insights', icon: Brain, accent: '#FF2D55', blob: 'hero-tab-a' },
  { id: 'seller-calc', label: 'Selling your home?', icon: Home, accent: '#1A1A2E', blob: 'hero-tab-b' },
];

/**
 * Sticky hero tab bar — logo left, three organic "hero" tabs center,
 * profile / sign-in right. Replaces the old nav-links + CTA row.
 */
export default function HeroTabBar({ onTabClick, user, isAuthenticated, isLoadingAuth, track, t }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
      <style>{`
        .hero-tab-a { border-radius: 18px 22px 16px 24px; }
        .hero-tab-b { border-radius: 22px 18px 24px 16px; }
        .hero-tab-c { border-radius: 20px 16px 22px 18px; }
        .hero-tab { box-shadow: 0 6px 18px -8px rgba(0,0,0,0.25); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <div className="flex items-center gap-2 shrink-0">
        <img src={LOGO} alt="Hapstr" className="w-10 h-10 sm:w-12 sm:h-12 object-contain" />
      </div>

      <div className="flex flex-1 items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
        {TABS.map(({ id, label, icon: Icon, accent, blob }) => (
          <button
            key={id}
            type="button"
            onClick={() => onTabClick?.(id)}
            className={`hero-tab ${blob} shrink-0 inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold transition-transform hover:scale-[1.04] focus:outline-none`}
            style={{
              color: accent,
              background: 'rgba(255,255,255,0.88)',
            }}
          >
            <Icon className="w-4 h-4 shrink-0" strokeWidth={2.4} />
            <span className="whitespace-nowrap">{label}</span>
          </button>
        ))}
      </div>

      <div className="shrink-0 flex items-center gap-2">
        <Link
          to={`/open-house/${OPEN_HOUSE_TOKEN}`}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-full bg-[#1A1A2E] text-[#F6F1EA] hover:bg-[#2A2A3C] transition-colors whitespace-nowrap"
          aria-label="Open House"
        >
          <DoorOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Open House</span>
        </Link>
        <LanguageToggle variant="nav" />
        {isLoadingAuth || (isAuthenticated && !user) ? (
          <div className="w-9 h-9" aria-hidden />
        ) : isAuthenticated ? (
          <BuyerProfileMenu variant="light" dashboardHref="/my-properties/map" user={user} avatarOnly />
        ) : (
          <Link
            to="/login"
            onClick={track('Sign in')}
            className="flex items-center justify-center w-9 h-9 rounded-full border border-black/15 hover:bg-black/5 transition-all"
            style={{ color: '#4a4a6a' }}
            aria-label={t('nav.signIn')}
          >
            <User className="w-4 h-4 shrink-0" />
          </Link>
        )}
      </div>
    </div>
  );
}