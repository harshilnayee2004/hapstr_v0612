import { Link } from 'react-router-dom';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { DEMO_OPEN_HOUSE_PATH } from '@/lib/openHouseCtaTracking';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'How it works', href: '#how-it-works' },
      { label: 'For buyers', href: '#for-buyers' },
      { label: 'Start a folder', to: DEMO_OPEN_HOUSE_PATH },
      { label: 'Seller calculator', to: '/seller-calculator' },
    ],
  },
  {
    title: 'For realtors',
    links: [
      { label: 'Realtor login', to: REALTOR_LOGIN_HREF },
      { label: 'Publish a listing', to: REALTOR_LOGIN_HREF },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', to: '/login?redirect=/buyer-open-house' },
      { label: 'Buyer home', to: '/my-properties/dashboard' },
    ],
  },
];

function FooterLink({ item }) {
  const className =
    'text-sm text-[#C8C2B8] transition-colors hover:text-[#F6F1EA]';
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

export default function FreeStartLandingFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#2A2A3C] bg-[#1A1A2E] text-[#F6F1EA]">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.2fr_repeat(3,1fr)] md:gap-8">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5" aria-label="HapSTR home">
              <HapstrLogo height={28} variant="white" />
              <span className="text-[15px] font-bold tracking-tight">HapSTR</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#C8C2B8]">
              One folder for every home you tour — photos, notes, and decisions in one place.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A847C]">
                {column.title}
              </p>
              <ul className="mt-4 space-y-3">
                {column.links.map((item) => (
                  <li key={item.label}>
                    <FooterLink item={item} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#8A847C]">© {year} HapSTR. All rights reserved.</p>
          <div className="flex items-center gap-5 text-xs text-[#8A847C]">
            <Link
              to="/hapstr-privacy-policy.html"
              className="transition-colors hover:text-[#F6F1EA]"
            >
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
