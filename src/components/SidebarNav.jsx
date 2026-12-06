import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ChevronLeft,
  ChevronRight,
  Box,
  MessageSquare,
  BarChart3,
  Camera,
} from 'lucide-react';
import SidebarProfileMenu from '@/components/SidebarProfileMenu';
import LanguageToggle from '@/components/LanguageToggle';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import AreaSwitch from '@/components/AreaSwitch';
import { useRealtorUnreadCount } from '@/hooks/useUnreadMessageCount';
import CountBadge from '@/components/workspace-shell/CountBadge';
import { preloadPath } from '@/routes/lazyPages';

/** Plain-English labels — easy for anyone to understand (Apple-style clarity). */
const APP_NAV = [
  { path: '/app', icon: LayoutDashboard, label: 'Home', hint: 'See your day at a glance' },
  { path: '/app/listings', icon: Box, label: 'Listings', hint: 'Homes you are selling' },
  { path: '/app/open-houses', icon: Camera, label: 'Open houses', hint: 'Tour photos & visitors' },
  { path: '/app/buyer-intelligence', icon: Users, label: 'Buyers', hint: 'People interested in homes' },
  { path: '/app/analytics', icon: BarChart3, label: 'Reports', hint: 'Simple numbers & charts' },
  { path: '/app/messages', icon: MessageSquare, label: 'Messages', hint: 'Chat with buyers', badgeKey: 'messages' },
];

export default function SidebarNav({ collapsed, onToggle }) {
  const location = useLocation();
  const unread = useRealtorUnreadCount();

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
            <Link to="/app" className="min-w-0 flex-1 rounded-lg py-1 leading-tight outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2" title="Realtor home">
              <p className="truncate text-[13px] font-bold text-slate-900">Realtor</p>
              <p className="truncate text-[11px] text-slate-500">Your work home</p>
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
        {APP_NAV.map(({ path, icon: Icon, label, hint, badgeKey }) => {
          const active =
            location.pathname === path ||
            (path !== '/app' && path.length > 5 && location.pathname.startsWith(path));
          const badge = badgeKey === 'messages' ? unread : 0;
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
      </nav>

      <div className="shrink-0 space-y-2 border-t border-black/[0.06] px-2.5 pb-4 pt-3">
        <AreaSwitch collapsed={collapsed} />
        <LanguageToggle variant="sidebar" collapsed={collapsed} />
        <SidebarProfileMenu collapsed={collapsed} />
      </div>
    </aside>
  );
}