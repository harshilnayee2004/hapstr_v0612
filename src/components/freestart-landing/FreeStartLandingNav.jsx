import { Link } from 'react-router-dom';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import BuyerProfileMenu from '@/components/showcase/BuyerProfileMenu';
import {
  DEMO_OPEN_HOUSE_PATH,
  trackOpenHouseCtaClick,
} from '@/lib/openHouseCtaTracking';

const NAV_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'For realtors', href: '#for-realtors' },
  { label: 'Sellers', to: '/seller-calculator' },
];

const LINK_CLASS =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center whitespace-nowrap rounded-lg px-2 text-[14px] font-semibold text-[#1A1A2E]/75 transition-colors duration-150 hover:text-[#1A1A2E] outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E]';

function NavItem({ item }) {
  if (item.to) {
    return (
      <Link to={item.to} className={LINK_CLASS}>
        {item.label}
      </Link>
    );
  }
  return (
    <a href={item.href} className={LINK_CLASS}>
      {item.label}
    </a>
  );
}

export default function FreeStartLandingNav({ isAuthenticated }) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E4DCD2] bg-[#FAF7F2]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link
          to={HAPSTR_HOME_PATH}
          className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2"
          aria-label="HapSTR home"
        >
          <HapstrLogo height={28} variant="ink" />
          <span className="hidden text-[16px] font-bold tracking-tight text-[#1A1A2E] sm:inline">
            HapSTR
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-2 lg:flex" aria-label="Landing sections">
          {NAV_LINKS.map((item) => (
            <NavItem key={item.label} item={item} />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {!isAuthenticated ? (
            <Link to="/login?redirect=/buyer-open-house" className={`${LINK_CLASS} hidden sm:inline-flex`}>
              Sign in
            </Link>
          ) : (
            <BuyerProfileMenu
              variant="light"
              avatarOnly
              dashboardHref="/my-properties/collect"
            />
          )}
          <Link
            to={DEMO_OPEN_HOUSE_PATH}
            onClick={() => trackOpenHouseCtaClick('nav')}
            className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl bg-[#1A1A2E] px-4 text-[14px] font-semibold text-[#FAF7F2] transition-[background-color,transform] duration-200 hover:bg-[#2A2A3C] active:scale-[0.98] motion-reduce:transform-none outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2"
          >
            Start my home folder
          </Link>
        </div>
      </div>
    </header>
  );
}
