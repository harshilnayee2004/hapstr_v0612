import { Link, useLocation } from 'react-router-dom';
import { ChevronLeft, Menu } from 'lucide-react';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import { getRouteMeta, workspaceHome } from '@/lib/workspaceRoutes';
import { useBackLabel, useWorkspaceBack } from './useWorkspaceBack';
import CountBadge from './CountBadge';
import { useScrolledState } from './useScrolledState';

/**
 * Phone + tablet top bar (lg:hidden).
 * - Tab roots: brand mark + workspace name, and the menu button for secondary pages.
 * - Inner pages: a Back button and the page title, so no page is a dead end.
 * Hidden on full-height chat screens, which carry their own header.
 */
export function WorkspaceTopBar({ workspace, onOpenMore, moreCount = 0 }) {
  const { pathname } = useLocation();
  const meta = getRouteMeta(pathname);
  const goBack = useWorkspaceBack();
  const backLabel = useBackLabel();
  const { scrolled, pastTitle } = useScrolledState(pathname);
  if (meta?.hideTopBar) return null;
  const isRoot = !meta || meta.isTabRoot;
  const areaLabel = workspace === 'buyer' ? 'Buyer' : 'Realtor';

  return (
    <header
      className={`hs-topbar relative z-30 flex h-[52px] shrink-0 items-center gap-1 border-b bg-white/95 px-1.5 backdrop-blur-xl transition-colors duration-150 lg:hidden ${
        // 1px divider always (Daisy P2); a touch darker once content scrolls under it.
        scrolled ? 'border-[var(--hs-border)]' : 'border-[var(--hs-divider)]'
      }`}
    >
      {isRoot ? (
        <div className="flex min-w-0 flex-1 items-center gap-1 pl-1">
          <HapstrLogo height={22} variant="ink" to={HAPSTR_HOME_PATH} linkClassName="px-1.5" />
          <Link
            to={workspaceHome(workspace)}
            className="flex min-h-[44px] min-w-0 items-center rounded-xl px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E]"
            aria-label={`${areaLabel} home`}
          >
            <span className="truncate text-[13px] font-medium text-[var(--hs-text-3)]">{areaLabel}</span>
          </Link>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={goBack}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-0.5 rounded-full pl-1 pr-2.5 text-[15px] font-medium text-[var(--hs-text-1)] hover:bg-[var(--hs-surface-2)]"
            aria-label={`Back to ${backLabel}`}
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={1.9} aria-hidden />
            <span className="max-w-[9rem] truncate">{backLabel}</span>
          </button>
          <p
            aria-hidden={!pastTitle}
            className={`pointer-events-none absolute left-1/2 max-w-[45%] -translate-x-1/2 truncate text-[15px] font-semibold text-[var(--hs-text-1)] transition-opacity duration-150 ${
              pastTitle ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {meta.title}
          </p>
          <span className="flex-1" />
        </>
      )}
      {onOpenMore ? (
        <button
          type="button"
          onClick={onOpenMore}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--hs-text-2)] hover:bg-[var(--hs-surface-2)]"
          aria-label="Menu"
          aria-haspopup="dialog"
        >
          <Menu className="h-5 w-5" strokeWidth={1.9} />
          {moreCount > 0 ? <CountBadge count={moreCount} className="absolute right-1 top-1" /> : null}
        </button>
      ) : null}
    </header>
  );
}

/**
 * Desktop "back" row for inner pages (tab roots already have the rail highlight).
 */
export function WorkspaceBackRow() {
  const { pathname } = useLocation();
  const meta = getRouteMeta(pathname);
  const goBack = useWorkspaceBack();
  const backLabel = useBackLabel();
  if (!meta || meta.isTabRoot || meta.hideTopBar) return null;

  return (
    <div className="hidden h-12 shrink-0 items-center border-b border-[var(--hs-divider)] bg-white/80 px-4 lg:flex">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-[var(--hs-text-2)] hover:bg-[var(--hs-surface-2)] hover:text-[var(--hs-text-1)]"
      >
        <ChevronLeft className="h-4 w-4" />
        {backLabel}
      </button>
      <span className="mx-1 text-[13px] text-[var(--hs-icon-muted)]" aria-hidden>/</span>
      <span className="truncate text-[13px] font-semibold text-[var(--hs-text-1)]">{meta.title}</span>
    </div>
  );
}
