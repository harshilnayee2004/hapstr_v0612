import { useMemo, useState } from 'react';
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
import HapstrLogo from '@/components/brand/HapstrLogo';
import AreaSwitch from '@/components/AreaSwitch';
import AdminWorkspaceHeadline from '@/components/admin/AdminWorkspaceHeadline';
import { useAuth } from '@/lib/AuthContext';
import { useAdminSearch } from '@/features/admin/hooks/useAdminData';
import { useAdminFeedbackUnread } from '@/features/admin/hooks/useAdminFeedbackUnread';
import { feedbackBadgeLabel, hasUnreadNotifications } from '@/lib/adminFeedbackBadge';
import { toast } from '@/components/ui/use-toast';

const FEEDBACK_NAV_PATH = '/admin/feedback';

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
      { to: '/admin/listing-history', label: 'URL History', icon: History },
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
      { to: '/admin/settings/internal', label: 'Internal testers', icon: UserCog },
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
          <p className="px-3 mb-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-ds-text-3">
            {section.label}
          </p>
          <div className="space-y-0.5">
            {section.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex h-9 items-center gap-2.5 px-3 rounded-[10px] text-[13px] font-medium transition-colors duration-200 ${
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
    <div className="workspace-light ds flex h-screen overflow-hidden bg-ds-bg text-ds-text-1">
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200/80 bg-white">
        <div className="h-14 px-4 flex items-center border-b border-slate-100">
          <Link to="/admin" className="flex items-center gap-2.5 min-w-0" title="Admin home">
            <HapstrLogo height={28} variant="ink" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 leading-tight">HapSTR Admin</p>
              <p className="text-[10px] text-slate-500 truncate">Platform control</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <NavItems feedbackUnreadCount={feedbackUnreadCount} />
        </nav>

        <div className="p-3 border-t border-slate-100">
          <AreaSwitch />
        </div>
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button type="button" className="absolute inset-0 bg-slate-900/30" aria-label="Close menu" onClick={closeMobile} />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 flex flex-col shadow-xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100">
              <Link to="/admin" onClick={closeMobile} title="Admin home">
                <HapstrLogo height={26} variant="ink" />
              </Link>
              <button type="button" onClick={closeMobile} className="text-slate-500 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-2 py-3">
              <NavItems
                onNavigate={closeMobile}
                feedbackUnreadCount={feedbackUnreadCount}
              />
            </nav>
            <div className="p-3 border-t border-slate-100">
              <AreaSwitch />
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Dashboard shows its own quiet Live pill in the page header. */}
        {pathname !== '/admin' ? <AdminWorkspaceHeadline /> : null}
        <header className="h-14 shrink-0 border-b border-slate-200/80 bg-white px-3 sm:px-5 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="tap44 lg:hidden h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="w-4 h-4" />
          </button>

          {!searchOpen ? (
            <h1 className="sm:hidden flex-1 min-w-0 truncate text-[15px] font-semibold text-slate-900" data-testid="admin-page-title">
              {pageTitle}
            </h1>
          ) : null}

          <div className={`relative flex-1 max-w-xl ${searchOpen ? '' : 'hidden sm:block'}`}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus={searchOpen}
              onBlur={() => { if (!query) setSearchOpen(false); }}
              placeholder="Search users, listings, workspaces…"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-slate-400"
            />
            {resultGroups.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg z-40 overflow-hidden max-h-80 overflow-y-auto">
                {resultGroups.map((group) => (
                  <div key={group.label} className="py-2">
                    <p className="px-3 text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">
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
                        className="w-full text-left px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 truncate"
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
            {!searchOpen ? (
              <button
                type="button"
                className="tap44 sm:hidden h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500"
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
                className="hidden sm:inline-flex h-9 items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Quick actions
              </button>
              {quickOpen && (
                <div className="absolute right-0 top-full mt-1 w-48 rounded-xl border border-slate-200 bg-white shadow-lg z-40 py-1">
                  {[
                    { label: 'Feedback', path: '/admin/feedback' },
                    { label: 'Invite admin', path: '/admin/settings' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      onClick={() => {
                        setQuickOpen(false);
                        navigate(item.path);
                        toast({ title: item.label });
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
              className="tap44 relative h-9 w-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-50"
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

            <div className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center">
                <Shield className="w-3.5 h-3.5" />
              </div>
              <div className="hidden sm:block leading-tight min-w-0">
                <p className="text-xs font-semibold truncate text-slate-900">{user?.full_name || 'Admin'}</p>
                <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 xl:px-8 flex flex-col">
          <div className="flex-1 min-h-0 flex flex-col">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
