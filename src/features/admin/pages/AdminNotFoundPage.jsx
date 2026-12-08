import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';

const QUICK_LINKS = [
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/listings', label: 'Listings' },
  { to: '/admin/workspaces', label: 'Workspaces' },
];

/**
 * Unknown /admin/... path: stays inside the admin shell (sidebar and header) with clear ways back.
 * Daisy polish (8 Dec 2026): quiet 404 eyebrow, the path in a mono chip, one primary + 3 quick links.
 */
export default function AdminNotFoundPage() {
  const { pathname } = useLocation();
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-10 sm:py-16">
      <div className="ds-fade rounded-[16px] border border-ds-border bg-ds-surface px-6 py-10 text-center shadow-ds-1 sm:px-10 sm:py-12">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-ds-surface-2 text-ds-text-1" aria-hidden>
          <Compass className="h-6 w-6" strokeWidth={1.75} />
        </span>
        <p className="mt-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-ds-text-3">Error 404</p>
        <h1 className="mt-1 text-[20px] font-bold leading-7 text-ds-text-1 sm:text-[28px] sm:leading-9">This admin page doesn't exist</h1>
        <p className="mx-auto mt-2 max-w-[40ch] text-[14px] leading-5 text-ds-text-2">
          There is nothing at{' '}
          <code className="break-all rounded-[6px] bg-ds-surface-2 px-1.5 py-0.5 font-mono text-[12px] text-ds-text-1">{pathname}</code>.
          Use the menu, or go back to the dashboard.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/admin" className="adm-btn adm-btn-primary adm-press">
            Admin dashboard
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <nav aria-label="Popular admin pages" className="mt-6 border-t border-ds-divider pt-4">
          <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[14px]">
            {QUICK_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="adm-link inline-flex min-h-11 items-center sm:min-h-8">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
