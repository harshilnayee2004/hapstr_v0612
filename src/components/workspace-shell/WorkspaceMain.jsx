import { Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { documentTitleFor, getRouteMeta } from '@/lib/workspaceRoutes';
import PageSkeleton from './PageSkeleton';
import { readScroll, saveScroll, SCROLL_TOP_EVENT } from './scrollMemory';
import { useTrackWorkspaceTrail } from './useWorkspaceBack';

/**
 * The workspace scroll container. Keeps the shell (rail, top bar, tab bar)
 * mounted while pages change, and adds:
 * - per-page scroll memory (tab roots and Back restore where you were),
 * - a 180 ms fade on route change (opacity only, so fixed overlays never shift;
 *   reduced-motion users get none),
 * - a Suspense boundary so lazy pages show a skeleton inside the shell,
 * - "Page · HapSTR" document titles.
 */
export default function WorkspaceMain({ className = '' }) {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const ref = useRef(null);
  useTrackWorkspaceTrail();

  useEffect(() => {
    document.title = documentTitleFor(pathname);
  }, [pathname]);

  // Leaving the shell (workspace -> admin / public page) resets to the neutral default. Do NOT capture
  // document.title at mount: when arriving from another titled page (e.g. admin) that value is stale and
  // would leak back onto the next page. The destination page sets its own title in its own effect.
  useEffect(() => () => { document.title = 'HapSTR'; }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const meta = getRouteMeta(pathname);
    const restore = navigationType === 'POP' || Boolean(meta?.isTabRoot);
    const target = restore ? readScroll(pathname) : 0;
    el.scrollTop = target;

    // Content (lazy chunk, data) may still be loading: retry the restore for a
    // short while, and stop as soon as the user scrolls themselves.
    let frames = 0;
    let raf = 0;
    let userMoved = false;
    const markUser = () => { userMoved = true; };
    const settle = () => {
      if (userMoved || frames++ > 45) return;
      if (Math.abs(el.scrollTop - target) > 2 && el.scrollHeight - el.clientHeight >= target) {
        el.scrollTop = target;
      }
      if (Math.abs(el.scrollTop - target) > 2) raf = requestAnimationFrame(settle);
    };
    if (target > 0) raf = requestAnimationFrame(settle);

    const onScroll = () => saveScroll(pathname, el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('wheel', markUser, { passive: true });
    el.addEventListener('touchmove', markUser, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('wheel', markUser);
      el.removeEventListener('touchmove', markUser);
    };
  }, [pathname, navigationType]);

  useEffect(() => {
    const toTop = () => {
      const el = ref.current;
      if (!el) return;
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    };
    window.addEventListener(SCROLL_TOP_EVENT, toTop);
    return () => window.removeEventListener(SCROLL_TOP_EVENT, toTop);
  }, []);

  return (
    <main
      ref={ref}
      id="workspace-main"
      className={`hs-main relative min-h-0 flex-1 overflow-y-auto overscroll-contain ${className}`}
    >
      <div key={pathname} className="hs-route-enter min-h-full">
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </div>
    </main>
  );
}
