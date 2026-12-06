import { Link } from 'react-router-dom';
import HapstrLogo from '@/components/brand/HapstrLogo';
import BuyerProfileMenu from '@/components/showcase/BuyerProfileMenu';
import {
  DEMO_OPEN_HOUSE_PATH,
  trackOpenHouseCtaClick,
} from '@/lib/openHouseCtaTracking';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';

const NAV_LINKS = [
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'For Buyers', href: '#for-buyers' },
  { label: 'For Realtors', to: REALTOR_LOGIN_HREF },
  { label: 'Selling?', to: '/seller-calculator' },
];

function NavItem({ item }) {
  const className =
    'text-[13px] font-semibold text-[#1A1A2E]/65 transition-colors hover:text-[#1A1A2E]';
  if (item.to) {
    return (
      <Link to={item.to} className={className}>
        {item.label}
      </Link>
    );
  }
  return (
    <a href={item.href} className={className}>
      {item.label}
    </a>
  );
}

export default function FreeStartLandingNav({ isAuthenticated }) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#1A1A2E]/10 bg-[#F6F1EA]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center px-5 sm:px-6">
        <Link
          to="/"
          className="mr-8 flex shrink-0 items-center gap-2.5"
          aria-label="HapSTR home"
        >
          <HapstrLogo height={28} variant="ink" />
          <span className="hidden text-[15px] font-bold tracking-tight text-[#1A1A2E] sm:inline">
            HapSTR
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex lg:gap-7">
          {NAV_LINKS.map((item) => (
            <NavItem key={item.label} item={item} />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {!isAuthenticated ? (
            <Link
              to="/login?redirect=/buyer-open-house"
              className="hidden text-[13px] font-semibold text-[#1A1A2E] transition-opacity hover:opacity-70 sm:inline"
            >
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
            className="inline-flex items-center rounded-xl bg-[#1A1A2E] px-4 py-2.5 text-[13px] font-semibold text-[#F6F1EA] transition-opacity hover:opacity-90"
          >
            Start My Folder
          </Link>
        </div>
      </div>
    </header>
  );
}
