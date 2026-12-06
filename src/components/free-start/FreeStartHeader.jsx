import { Link } from 'react-router-dom';
import HapstrLogo from '@/components/brand/HapstrLogo';

const NAV = ['Product', 'How it works', 'Pricing', 'FAQ', 'Blog'];
const PINK = '#ff0055';

export default function FreeStartHeader() {
  return (
    <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-black/5">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/buyer-open-house" className="flex items-center">
              <HapstrLogo height={28} variant="ink" />
        </Link>

        <div className="hidden md:flex items-center gap-7 text-sm font-medium" style={{ color: '#4a4a6a' }}>
          {NAV.map((n) => (
            <a key={n} href="#" className="hover:text-black transition-colors">
              {n}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm font-semibold text-black hover:underline">
            Log in
          </Link>
          <Link
            to="/app"
            className="px-4 py-2 rounded-full text-sm font-bold text-white shadow-sm hover:opacity-90 transition-opacity"
            style={{ background: PINK }}
          >
            Open Workspace
          </Link>
        </div>
      </div>
    </nav>
  );
}