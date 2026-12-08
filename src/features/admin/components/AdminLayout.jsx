import { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Box,
  Layers,
  Brain,
  BarChart3,
  Settings,
  Search,
  Bell,
  Shield,
  Menu,
  X,
  Plus,
  MessageCircleQuestion,
  History,
  FolderOpen,
  UserCog,
} from 'lucide-react';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import AreaSwitch from '@/components/AreaSwitch';
import { useAuth } from '@/lib/AuthContext';
import { useAdminSearch } from '@/features/admin/hooks/useAdminData';
import { adminDocumentTitle, DEFAULT_DOCUMENT_TITLE } from '@/features/admin/adminTitles';
import { useAdminFeedbackUnread } from '@/features/admin/hooks/useAdminFeedbackUnread';
import { feedbackBadgeLabel, hasUnreadNotifications } from '@/lib/adminFeedbackBadge';
import { toast } from '@/components/ui/use-toast';
import { preloadPath } from '@/routes/lazyPages';

const FEEDBACK_NAV_PATH = '/admin/feedback';

/** Shown for a moment while a page's code loads; the sidebar and header stay put. */
function AdminPageFallback() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading page">
      <div className="ds-skel h-8 w-48" />
      <div className="ds-skel h-4 w-80 max-w-full" />
      <div className="ds-skel mt-6 h-40 w-full" />
    </div>
  );
}

/** Same destinations as before — grouped so the sidebar is easier to scan. */
const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    ],
  },
  {
    label: 'People & inventory',
    items: [
      { to: '/admin/users', label: 'Users', icon: Users },
      { to: '/admin/listings', label: 'Listings', icon: Box },
      { to: '/admin/folders', label: 'Folders', icon: FolderOpen },
      { to: '/admin/listing-history', label: 'URL history', icon: History },
      { to: '/admin/workspaces', label: 'Workspaces', icon: Layers },
    ],
  },
  {
    label: 'Insights',
    items: [
      { to: '/admin/product-intelligence', label: 'Product Intelligence', icon: Brain },
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
      { to: FEEDBACK_NAV_PATH, label: 'Feedback', icon: MessageCircleQuestion },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/admin/settings', label: 'Settings', icon: Settings, end: true },
      { to: '/admin/settings/internal', label: 'Internal accounts', icon: UserCog },
    ],
  },
];

/** Page name for the phone top bar: longest matching nav route wins; detail pages fall back to their parent. */
function adminPageTitle(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/admin';
  const items = NAV_SECTIONS.flatMap((s) => s.items);
  const exact = items.find((i) => i.to === path);
  if (exact) return exact.label;
  if (/^\/admin\/users\/.+/.test(path)) return 'User profile';
  // Unlisted (not in the menu yet) pages still deserve a real title instead of "Admin".
  const UNLISTED = {
    '/admin/companies': 'Companies',
    '/admin/billing': 'Billing',
    '/admin/integrations': 'Integrations',
    '/admin/support': 'Support',
    '/admin/feature-flags': 'Feature flags',
    '/admin/system-health': 'System health',
    '/admin/hapstr-move': 'HapSTR Move',
  };
  if (UNLISTED[path]) return UNLISTED[path];
  const parent = items
    .filter((i) => i.to !== '/admin' && path.startsWith(`${i.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return parent ? parent.label : 'Admin';
}

function FeedbackUnreadBadge({ count }) {
  const display = feedbackBadgeLabel(count);
  if (display == null) return null; // unknown yet — don't flash 0
  const hasUnread = count > 0;
  // Hidden until there is something unread (Daisy's tinted pill would make "0" look urgent).
  if (!hasUnread) return null;

  return (
    <span
      className="ml-auto min-w-[20px] h-5 px-1.5 rounded-[6px] text-[11px] font-semibold flex items-center justify-center tabular-nums bg-ds-emphasis-tint text-ds-emphasis-on-tint"
      aria-label={`${count} unread Ask AI message${count === 1 ? '' : 's'}`}
    >
      {display}
    </span>
  );
}

/* Daisy fix: the Users badge showed site VISITORS (e.g. "1.2k+") next to "Users"; removed so the
   menu never mislabels a number. The real user count lives on the Users page. */

function NavItems({ onNavigate, feedbackUnreadCount = null }) {
  return (
    <>
      {NAV_SECTIONS.map((section) => (
        <div key={section.label} className="mb-4">
          <p className="px-3 mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-ds-text-3">
            {section.label}
          </p>
          <div className="space-y-0.5">
            {section.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                onPointerEnter={() => preloadPath(to)}
                onFocus={() => preloadPath(to)}
                className={({ isActive }) =>
                  `adm-press flex h-10 items-center gap-3 px-3 rounded-[8px] text-[14px] font-medium ${
                    isActive
                      ? 'bg-ds-text-1 text-white shadow-ds-1'
                      : 'text-ds-text-2 hover:text-ds-text-1 hover:bg-ds-surface-2'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="flex-1 min-w-0 truncate">{label}</span>
                {to === FEEDBACK_NAV_PATH ? <FeedbackUnreadBadge count={feedbackUnreadCount} /> : null}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

export default function AdminLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pageTitle = adminPageTitle(pathname);

  // Browser-tab title: "<Page> · Admin · HapSTR", set once here from the route. On leaving admin, reset to
  // the neutral default (never a captured value, which can be stale) so the next page sets its own.
  useEffect(() => { document.title = adminDocumentTitle(pathname); }, [pathname]);
  useEffect(() => () => { document.title = DEFAULT_DOCUMENT_TITLE; }, []);
  const { data: searchResults } = useAdminSearch(query);
  const feedbackUnreadCount = useAdminFeedbackUnread();

  const resultGroups = useMemo(() => {
    if (!searchResults) return [];
    return [
      { label: 'Users', items: (searchResults.users || []).map((u) => ({ id: u.id, title: u.name, to: `/admin/users/${u.id}` })) },
      { label: 'Listings', items: (searchResults.listings || []).map((l) => ({ id: l.id, title: l.address, to: '/admin/listings' })) },
      { label: 'Workspaces', items: (searchResults.workspaces || []).map((w) => ({ id: w.id, title: w.name, to: '/admin/workspaces' })) },
      { label: 'Tickets', items: (searchResults.tickets || []).map((t) => ({ id: t.id, title: t.title, to: '/admin/support' })) },
    ].filter((g) => g.items.length > 0);
  }, [searchResults]);

  const closeMobile = () => setMobileOpen(false);

  return (
    <div className="workspace-light ds flex h-screen overflow-hidden bg-ds-bg text-ds-text-1" data-admin-shell="daisy-1206">
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-ds-border bg-ds-surface">
        <div className="h-16 px-4 flex items-center border-b border-ds-divider">
          <div className="flex items-center gap-1.5 min-w-0">
            <HapstrLogo height={28} variant="ink" to={HAPSTR_HOME_PATH} />
            <Link to="/admin" className="min-w-0 flex-1 rounded-lg py-1 leading-tight outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2" title="Admin home">
              <p className="text-[14px] font-bold text-ds-text-1 leading-5">HapSTR Admin</p>
              <p className="text-[12px] text-ds-text-3 leading-4 truncate">Platform control</p>
            </Link>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Admin">
          <NavItems feedbackUnreadCount={feedbackUnreadCount} />
        </nav>

        <div className="p-3 border-t border-ds-divider">
          <AreaSwitch />
        </div>
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button type="button" className="adm-backdrop absolute inset-0 bg-slate-900/40" aria-label="Close menu" onClick={closeMobile} />
          <aside className="adm-drawer relative w-72 max-w-[85vw] h-full bg-ds-surface border-r border-ds-border flex flex-col shadow-ds-2" role="dialog" aria-modal="true" aria-label="Admin menu">
            <div className="h-14 px-4 flex items-center justify-between border-b border-ds-divider">
              <HapstrLogo height={26} variant="ink" to={HAPSTR_HOME_PATH} onClick={closeMobile} />
              <button type="button" onClick={closeMobile} className="adm-press tap44 h-10 w-10 -mr-2 rounded-[8px] flex items-center justify-center text-ds-text-2 hover:bg-ds-surface-2" aria-label="Close menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Admin">
              <NavItems
                onNavigate={closeMobile}
                feedbackUnreadCount={feedbackUnreadCount}
              />
            </nav>
            <div className="p-3 border-t border-ds-divider">
              <AreaSwitch />
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Dashboard shows its own quiet Live pill in the page header. */}
        {/* Daisy: the full-width Live strip is now a compact pill in the header (saves 32px of chrome per page). */}
        <header className="h-16 shrink-0 border-b border-ds-border bg-ds-surface px-4 sm:px-6 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="adm-press tap44 lg:hidden h-10 w-10 rounded-[8px] border border-ds-border bg-ds-surface flex items-center justify-center text-ds-text-2 hover:bg-ds-surface-2"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="w-4 h-4" />
          </button>

          {!searchOpen ? (
            <p className="sm:hidden flex-1 min-w-0 truncate text-[16px] font-semibold text-ds-text-1" data-testid="admin-page-title">
              {pageTitle}
            </p>
          ) : null}

          <div className={`relative flex-1 max-w-xl ${searchOpen ? '' : 'hidden sm:block'}`}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ds-text-3" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus={searchOpen}
              onBlur={() => { if (!query) setSearchOpen(false); }}
              placeholder="Search users, listings, workspaces…"
              aria-label="Search admin"
              className="adm-input pl-9"
            />
            {resultGroups.length > 0 && (
              <div className="ds-enter absolute top-full left-0 right-0 mt-2 rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-2 z-40 overflow-hidden max-h-80 overflow-y-auto">
                {resultGroups.map((group) => (
                  <div key={group.label} className="py-2">
                    <p className="px-3 text-[12px] uppercase tracking-[0.06em] text-ds-text-3 font-semibold mb-1">
                      {group.label}
                    </p>
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setQuery('');
                          navigate(item.to);
                        }}
                        className="adm-press w-full text-left px-3 py-2 text-[14px] text-ds-text-1 hover:bg-ds-surface-2 truncate"
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {pathname !== '/admin' ? (
              <span className="hidden md:inline-flex h-7 items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 text-[12px] font-semibold text-[#15803D]" title="Connected to HapSTR data">
                <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" aria-hidden />
                Live
              </span>
            ) : null}
            {!searchOpen ? (
              <button
                type="button"
                className="adm-press tap44 sm:hidden h-10 w-10 rounded-[8px] border border-ds-border bg-ds-surface flex items-center justify-center text-ds-text-2 hover:bg-ds-surface-2"
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
            ) : null}
            <div className="relative">
              <button
                type="button"
                onClick={() => setQuickOpen((v) => !v)}
                aria-expanded={quickOpen}
                className="adm-btn adm-press hidden sm:inline-flex"
              >
                <Plus className="w-4 h-4" aria-hidden />
                Quick actions
              </button>
              {quickOpen && (
                <div className="ds-enter absolute right-0 top-full mt-2 w-52 rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-2 z-40 py-1">
                  {[
                    { label: 'Feedback', path: '/admin/feedback' },
                    { label: 'Invite admin', path: '/admin/settings' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      className="adm-press w-full text-left px-4 py-2 text-[14px] text-ds-text-1 hover:bg-ds-surface-2"
                      onClick={() => {
                        setQuickOpen(false);
                        navigate(item.path);
                        // navigation only: the page title is the confirmation
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="adm-press tap44 relative h-10 w-10 rounded-[8px] border border-ds-border bg-ds-surface flex items-center justify-center text-ds-text-2 hover:text-ds-text-1 hover:bg-ds-surface-2"
              title="Notifications"
              aria-label={hasUnreadNotifications(feedbackUnreadCount) ? `Notifications: ${feedbackUnreadCount} unread` : 'Notifications'}
              onClick={() => (hasUnreadNotifications(feedbackUnreadCount)
                ? navigate(FEEDBACK_NAV_PATH)
                : toast({ title: 'No new notifications', description: 'You’re caught up.' }))}
            >
              <Bell className="w-4 h-4" />
              {hasUnreadNotifications(feedbackUnreadCount) ? (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-ds-emphasis" aria-hidden="true" />
              ) : null}
            </button>

            <div className="h-10 px-2 sm:px-3 rounded-[8px] border border-ds-border bg-ds-surface flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-ds-surface-2 text-ds-text-1 flex items-center justify-center">
                <Shield className="w-3.5 h-3.5" />
              </div>
              <div className="hidden sm:block leading-tight min-w-0">
                <p className="text-[12px] font-semibold truncate text-ds-text-1 leading-4">{user?.full_name || 'Admin'}</p>
                <p className="text-[12px] text-ds-text-3 truncate leading-4 max-w-[180px]">{user?.email}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 md:p-6 xl:p-8 flex flex-col">
          <div key={pathname} className="adm-page flex-1 min-h-0 flex flex-col w-full max-w-[1360px] mx-auto">
            <Suspense fallback={<AdminPageFallback />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
