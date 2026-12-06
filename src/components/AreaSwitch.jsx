import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformAdmin } from '@/lib/adminAuth';
import { savePortalPreference } from '@/lib/portalPreference';

const AREAS = [
  { id: 'buyer', label: 'Buyer', short: 'B', to: '/my-properties/dashboard' },
  { id: 'realtor', label: 'Realtor', short: 'R', to: '/app' },
  { id: 'admin', label: 'Admin', short: 'A', to: '/admin', adminOnly: true },
];

function currentArea(pathname) {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/my-properties')) return 'buyer';
  return 'realtor';
}

/** Same three doors in buyer, realtor, and admin. The highlighted one is where you are. */
export default function AreaSwitch({ collapsed = false }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const here = currentArea(pathname);
  const areas = AREAS.filter((area) => !area.adminOnly || isPlatformAdmin(user));

  return (
    <div className={collapsed ? 'px-1.5' : 'px-1'}>
      {!collapsed && (
        <p className="mb-1.5 px-1 text-[12px] font-semibold uppercase tracking-wide text-slate-600">
          You are in
        </p>
      )}
      <div className={`grid gap-0.5 bg-ds-surface-2 p-0.5 ${collapsed ? 'grid-cols-1 rounded-[18px]' : 'h-9 grid-cols-3 rounded-full'}`}>
        {areas.map((area) => {
          const active = area.id === here;
          return (
            <Link
              key={area.id}
              to={area.to}
              title={active ? `${area.label} — you are here` : `Go to ${area.label}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                if (user && (area.id === 'buyer' || area.id === 'realtor')) {
                  savePortalPreference(user, area.id);
                }
              }}
              className={`flex flex-1 items-center justify-center rounded-full px-2 text-center text-[12px] font-semibold transition-colors duration-200 ${
                collapsed ? 'h-8' : 'h-full'
              } ${
                active ? 'bg-[#0F172A] text-white' : 'text-ds-text-2 hover:text-ds-text-1'
              }`}
            >
              {collapsed ? area.short : area.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
