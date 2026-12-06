import * as Dialog from '@radix-ui/react-dialog';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, LogIn, LogOut, X } from 'lucide-react';
import AreaSwitch from '@/components/AreaSwitch';
import LanguageToggle from '@/components/LanguageToggle';
import { useAuth } from '@/lib/AuthContext';
import { moreFor, isNavItemActive } from '@/lib/workspaceRoutes';
import { preloadPath } from '@/routes/lazyPages';
import { navIcon } from './navIcons';

/**
 * Phone bottom sheet with everything that does not fit the five tabs:
 * secondary pages, the Buyer / Realtor / Admin switch, language and account.
 * Before this, these were only reachable from the desktop sidebar.
 */
export default function WorkspaceMoreSheet({ workspace, open, onOpenChange }) {
  const { pathname } = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const items = moreFor(workspace);
  const close = () => onOpenChange(false);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="hs-sheet-overlay fixed inset-0 z-[60] bg-[rgba(15,23,42,0.32)]" />
        <Dialog.Content
          className={`${workspace === 'buyer' ? 'buyer-shell' : 'realtor-shell'} hs-sheet fixed inset-x-0 bottom-0 z-[61] max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white pb-[calc(16px+env(safe-area-inset-bottom))] text-[var(--hs-text-1)] shadow-[0_-8px_24px_rgba(15,23,42,0.10)] focus:outline-none lg:hidden`}
        >
          <div className="sticky top-0 z-[1] flex items-center justify-between bg-white px-4 pb-2 pt-3">
            <div aria-hidden className="absolute left-1/2 top-1.5 h-1 w-9 -translate-x-1/2 rounded-full bg-[var(--hs-border)]" />
            <Dialog.Title className="pt-2 text-[16px] font-semibold">Menu</Dialog.Title>
            <Dialog.Close
              className="mt-1 flex h-11 w-11 items-center justify-center rounded-full text-[var(--hs-text-2)] hover:bg-[var(--hs-surface-2)]"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">More pages and account options</Dialog.Description>

          <ul className="mx-3 overflow-hidden rounded-xl border border-[var(--hs-border)]">
            {items.map((item, i) => {
              const Icon = navIcon(workspace, item.id);
              const active = isNavItemActive(pathname, item);
              return (
                <li key={item.id} className={i > 0 ? 'border-t border-[var(--hs-divider)]' : ''}>
                  <Link
                    to={item.path}
                    onClick={close}
                    onTouchStart={() => preloadPath(item.path)}
                    aria-current={active ? 'page' : undefined}
                    title={item.hint || undefined}
                    className={`flex min-h-[44px] items-center gap-3 px-3.5 ${active ? 'bg-[var(--hs-bg)]' : ''}`}
                  >
                    <Icon className="h-5 w-5 shrink-0 text-[var(--hs-text-2)]" strokeWidth={1.7} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium leading-5">{item.label}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--hs-icon-muted)]" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mx-3 mt-4 space-y-3" onClick={(e) => {
            if (e.target.closest('a')) close();
          }}>
            <AreaSwitch />
            <LanguageToggle variant="sidebar" />
          </div>

          <div className="mx-3 mt-4 border-t border-[var(--hs-divider)] pt-3">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => logout()}
                className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-[15px] font-medium text-[var(--hs-text-2)] hover:bg-[var(--hs-surface-2)]"
              >
                <LogOut className="h-5 w-5" strokeWidth={1.7} aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  Sign out
                  {user?.email ? <span className="block truncate text-[13px] font-normal text-[var(--hs-text-3)]">{user.email}</span> : null}
                </span>
              </button>
            ) : (
              <Link
                to={`/login?redirect=${encodeURIComponent(pathname)}`}
                onClick={close}
                className="flex min-h-[48px] items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium text-[var(--hs-text-1)] hover:bg-[var(--hs-surface-2)]"
              >
                <LogIn className="h-5 w-5" strokeWidth={1.7} aria-hidden />
                Sign in
              </Link>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
