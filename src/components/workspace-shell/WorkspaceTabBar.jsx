import { Link, useLocation } from 'react-router-dom';
import { tabsFor, isNavItemActive, activeTabId } from '@/lib/workspaceRoutes';
import { preloadPath } from '@/routes/lazyPages';
import { navIcon } from './navIcons';
import CountBadge from './CountBadge';
import { clearScroll, requestScrollTop } from './scrollMemory';

/**
 * Phone bottom tab bar (hidden from md up, where the side rail takes over).
 * 64 px + safe area. Active = ink label/icon with a small emphasis dot.
 * The fifth slot stays Messages so unread counts are always visible; secondary
 * pages live in the "More" sheet opened from the top bar.
 */
export default function WorkspaceTabBar({ workspace, badges = {} }) {
  const { pathname } = useLocation();
  const tabs = tabsFor(workspace);
  const current = activeTabId(pathname);

  return (
    <nav
      className="hs-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-[var(--hs-border)] bg-white/95 backdrop-blur-xl lg:hidden"
      aria-label={workspace === 'buyer' ? 'Buyer tabs' : 'Realtor tabs'}
    >
      <ul className="mx-auto flex h-16 max-w-xl items-stretch px-1">
        {tabs.map((tab) => {
          const Icon = navIcon(workspace, tab.id);
          const active = current ? current === tab.id : isNavItemActive(pathname, tab);
          const count = tab.badgeKey ? badges[tab.badgeKey] : 0;
          return (
            <li key={tab.id} className="flex min-w-[64px] flex-1">
              <Link
                to={tab.path}
                aria-current={active ? 'page' : undefined}
                onPointerEnter={() => preloadPath(tab.path)}
                onTouchStart={() => preloadPath(tab.path)}
                onClick={(e) => {
                  // Re-tapping the current tab glides to the top instead of re-navigating.
                  if (active && pathname === tab.path) {
                    e.preventDefault();
                    clearScroll(tab.path);
                    requestScrollTop();
                  }
                }}
                className={`relative flex min-h-[44px] w-full flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors duration-150 ${
                  active ? 'text-[var(--hs-text-1)]' : 'text-[var(--hs-text-3)]'
                }`}
              >
                <span className="relative">
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.1 : 1.6} aria-hidden />
                  {count > 0 ? <CountBadge count={count} className="absolute -right-2.5 -top-1.5" /> : null}
                </span>
                <span className="max-w-full overflow-hidden text-ellipsis whitespace-nowrap leading-none">{tab.label}</span>
                <span
                  aria-hidden
                  className={`absolute bottom-1 h-1 w-1 rounded-full bg-[var(--hs-emphasis)] transition-opacity duration-150 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
