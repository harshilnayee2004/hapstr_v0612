import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getBackTarget, getRouteMeta, workspaceOf } from '@/lib/workspaceRoutes';

/** Last few in-app paths, so "Back" only uses history when it stays inside the workspace. */
const trail = [];

export function useTrackWorkspaceTrail() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (trail[trail.length - 1] !== pathname) trail.push(pathname);
    if (trail.length > 20) trail.shift();
  }, [pathname]);
}

function previousInWorkspace(pathname) {
  const prev = trail.length > 1 ? trail[trail.length - 2] : null;
  const idx = typeof window !== 'undefined' ? window.history.state?.idx ?? 0 : 0;
  return prev && idx > 0 && workspaceOf(prev) === workspaceOf(pathname) ? prev : null;
}

/** Title of the screen Back will land on (previous screen, else the declared parent). */
export function useBackLabel() {
  const { pathname } = useLocation();
  const target = previousInWorkspace(pathname) || getBackTarget(pathname);
  return getRouteMeta(target)?.title || 'Back';
}

/**
 * Back behaves like a native app: pop history when the previous screen is in
 * the same workspace, otherwise go to the page's declared parent.
 */
export function useWorkspaceBack() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return useCallback(() => {
    if (previousInWorkspace(pathname)) {
      trail.pop();
      navigate(-1);
      return;
    }
    navigate(getBackTarget(pathname), { replace: true });
  }, [navigate, pathname]);
}
