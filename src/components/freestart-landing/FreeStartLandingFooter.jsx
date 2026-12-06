import { Link } from 'react-router-dom';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import { DEMO_OPEN_HOUSE_PATH } from '@/lib/openHouseCtaTracking';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Features', href: '#features' },
      { label: 'How it works', href: '#how-it-works' },
      { label: 'Sample open house', to: DEMO_OPEN_HOUSE_PATH },
    ],
  },
  {
    title: 'Buyers',
    links: [
      { label: 'Why buyers use it', href: '#for-buyers' },
      { label: 'My home folders', to: '/my-properties/dashboard' },
      { label: 'Compare homes', to: '/my-properties/compare' },
    ],
  },
  {
    title: 'Realtors & sellers',
    links: [
      { label: 'Realtor sign in', to: REALTOR_LOGIN_HREF },
      { label: 'Why realtors use it', href: '#for-realtors' },
      { label: 'Seller calculator', to: '/seller-calculator' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', to: '/login?redirect=/buyer-open-house' },
      { label: 'Create account', to: '/register' },
      { label: 'Privacy policy', to: '/hapstr-privacy-policy.html' },
    ],
  },
];

const LINK_CLASS =
  'inline-flex min-h-[44px] min-w-[44px] items-center rounded-md text-[14px] text-[#C8C2B8] transition-colors duration-150 hover:text-[#FAF7F2] outline-none focus-visible:ring-2 focus-visible:ring-[#FAF7F2]';

function FooterLink({ item }) {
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

export default function FreeStartLandingFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#1A1A2E] text-[#FAF7F2]" aria-labelledby="landing-footer-title">
      <h2 id="landing-footer-title" className="sr-only">HapSTR site links</h2>
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-16 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <Link
              to={HAPSTR_HOME_PATH}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1A2E]"
              aria-label="HapSTR home"
            >
              <HapstrLogo height={28} variant="white" />
              <span className="text-[16px] font-bold tracking-tight">HapSTR</span>
            </Link>
            <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-[#C8C2B8]">
              The open-house companion for buyers, realtors and sellers.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#A39E96]">
                {column.title}
              </p>
              <ul className="mt-2">
                {column.links.map((item) => (
                  <li key={item.label}>
                    <FooterLink item={item} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-[#A39E96]">© {year} HapSTR. All rights reserved.</p>
          <p className="text-[12px] text-[#A39E96]">Made for open houses.</p>
        </div>
      </div>
    </footer>
  );
}
