import { Link, useLocation } from 'react-router-dom';
import {
  Map,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Search,
  DoorOpen,
  Share2,
  Scale,
  FileSignature,
  CalendarDays,
  LayoutDashboard,
  IdCard,
} from 'lucide-react';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import BuyerProfileMenu from '@/components/showcase/BuyerProfileMenu';
import LanguageToggle from '@/components/LanguageToggle';
import AreaSwitch from '@/components/AreaSwitch';
import { useBuyerUnreadCount } from '@/hooks/useUnreadMessageCount';
import CountBadge from '@/components/workspace-shell/CountBadge';
import WorkspaceTabBar from '@/components/workspace-shell/WorkspaceTabBar';
import { preloadPath } from '@/routes/lazyPages';

/** Path-aligned nav: Browse → Open houses → Compare → Offer (+ helpers). */
export const BUYER_NAV = [
  {
    path: '/my-properties/dashboard',
    icon: LayoutDashboard,
    label: 'Home',
    shortLabel: 'Home',
    hint: 'Your path at a glance',
  },
  {
    path: '/my-properties/collect',
    icon: Search,
    label: 'Browse',
    shortLabel: 'Browse',
    hint: 'Find and save listings',
  },
  {
    path: '/my-properties/open-houses',
    icon: DoorOpen,
    label: 'Open houses',
    shortLabel: 'Tours',
    hint: 'Going + attended',
  },
  {
    path: '/my-properties/compare',
    icon: Scale,
    label: 'Compare',
    shortLabel: 'Compare',
    hint: 'Up to 3 homes + costs',
  },
  {
    path: '/my-properties/offer',
    icon: FileSignature,
    label: 'Offer',
    shortLabel: 'Offer',
    hint: 'Generate an offer draft',
  },
  {
    path: '/my-properties/calendar',
    icon: CalendarDays,
    label: 'Calendar',
    shortLabel: 'Cal',
    hint: 'Dates you saved',
  },
  {
    path: '/my-properties/shared',
    icon: Share2,
    label: 'From your agent',
    shortLabel: 'Shared',
    hint: 'Homes your realtor sent',
  },
  {
    path: '/my-properties/business-cards',
    icon: IdCard,
    label: 'Business cards',
    shortLabel: 'Cards',
    hint: 'Cards from agents you met',
  },
  {
    path: '/my-properties/messages',
    icon: MessageSquare,
    label: 'Messages',
    shortLabel: 'Chats',
    hint: 'Chat with your agents',
  },
];

function isNavActive(pathname, item) {
  if (item.exact) return pathname === item.path;
  return pathname === item.path || pathname.startsWith(`${item.path}/`);
}

export default function BuyerSidebarNav({ collapsed, onToggle }) {
  const location = useLocation();
  const unread = useBuyerUnreadCount();

  return (
    <aside
      className={`flex h-full flex-col border-r border-black/[0.06] bg-white transition-all duration-300 ${
        collapsed ? 'w-[72px]' : 'w-60'
      }`}
    >
      <div
        className={`flex h-14 shrink-0 items-center border-b border-black/[0.06] ${
          collapsed ? 'justify-center px-2' : 'gap-2 px-3'
        }`}
      >
        {!collapsed && (
          <button
            type="button"
            onClick={onToggle}
            title="Hide menu names"
            aria-label="Hide menu names"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        {!collapsed && (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <HapstrLogo height={30} variant="ink" to={HAPSTR_HOME_PATH} />
            <Link to="/my-properties/dashboard" className="min-w-0 flex-1 rounded-lg py-1 leading-tight outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2" title="Buyer home">
              <p className="truncate text-[13px] font-bold text-slate-900">Buyer</p>
              <p className="truncate text-[11px] text-slate-400">Find your home</p>
            </Link>
          </div>
        )}
        {collapsed && (
          <HapstrLogo height={24} variant="ink" to={HAPSTR_HOME_PATH} linkClassName="justify-center" />
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Main menu">
        {collapsed && (
          <button
            type="button"
            onClick={onToggle}
            title="Show menu names"
            aria-label="Show menu names"
            className="mx-auto mb-1 flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
        {BUYER_NAV.map(({ path, icon: Icon, label, hint }) => {
          const active = isNavActive(location.pathname, {
            path,
            exact: path === '/my-properties/dashboard',
          });
          const badge = path === '/my-properties/messages' ? unread : 0;
          return (
            <Link
              key={path}
              to={path}
              title={collapsed ? `${label} — ${hint}` : hint}
              aria-current={active ? 'page' : undefined}
              onPointerEnter={() => preloadPath(path)}
              onFocus={() => preloadPath(path)}
              className={`relative flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] font-medium transition-colors duration-200 ${
                active
                  ? 'bg-ds-text-1 text-white shadow-ds-1'
                  : 'text-ds-text-2 hover:bg-ds-surface-2 hover:text-ds-text-1'
              } ${collapsed ? 'justify-center' : ''}`}
            >
              <span className="relative shrink-0">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
                {collapsed && badge > 0 ? (
                  <CountBadge count={badge} className="absolute -right-2 -top-1.5" />
                ) : null}
              </span>
              {!collapsed && (
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 leading-5">
                    <span>{label}</span>
                    {badge > 0 ? <CountBadge count={badge} tone={active ? 'onDark' : 'tint'} className="h-[18px] min-w-[18px]" /> : null}
                  </span>
                </span>
              )}
            </Link>
          );
        })}
        <Link
          to="/my-properties/map"
          title={collapsed ? '3D map' : 'See homes on a 3D map'}
          aria-current={location.pathname.startsWith('/my-properties/map') ? 'page' : undefined}
          className={`flex min-h-[44px] items-center gap-3 rounded-2xl px-3 py-3 text-[15px] font-semibold transition-colors ${
            location.pathname.startsWith('/my-properties/map')
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          } ${collapsed ? 'justify-center' : ''}`}
        >
          <Map className="h-5 w-5 shrink-0" strokeWidth={1.75} />
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block leading-none">3D map</span>
              <span className="mt-1 block text-[11px] font-medium leading-none text-slate-400">
                See homes in place
              </span>
            </span>
          )}
        </Link>
      </nav>

      <div className="shrink-0 space-y-2 border-t border-black/[0.06] px-2.5 pb-4 pt-3">
        <AreaSwitch collapsed={collapsed} />
        <LanguageToggle variant="sidebar" collapsed={collapsed} />
        <div className={`flex ${collapsed ? 'justify-center' : ''}`}>
          <BuyerProfileMenu
            variant="light"
            showPortalSwitch
            avatarOnly={collapsed}
            placement="side"
            dashboardHref="/my-properties/dashboard"
          />
        </div>
      </div>
    </aside>
  );
}

/** Phone tab bar — now the shared workspace tab bar (kept as an export for compatibility). */
export function BuyerMobileNav() {
  const unread = useBuyerUnreadCount();
  return <WorkspaceTabBar workspace="buyer" badges={{ messages: unread }} />;
}
