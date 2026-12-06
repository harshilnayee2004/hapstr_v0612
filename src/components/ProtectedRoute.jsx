import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';

const DefaultFallback = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

/**
 * @param {object} props
 * @param {boolean} [props.allowGuest] - When true, unauthenticated users can enter (guest claim minted in-page).
 */
export default function ProtectedRoute({
  fallback = <DefaultFallback />,
  unauthenticatedElement,
  allowGuest = false,
}) {
  const { isAuthenticated, isLoadingAuth, authChecked, authError, checkUserAuth } = useAuth();

  useEffect(() => {
    if (!authChecked && !isLoadingAuth) {
      checkUserAuth();
    }
  }, [authChecked, isLoadingAuth, checkUserAuth]);

  if (isLoadingAuth || !authChecked) {
    return fallback;
  }

  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }

  // Guest-allowed routes stay open even if platform public-settings reported auth_required.
  if (authError?.type === 'auth_required' && !allowGuest && !isAuthenticated) {
    return unauthenticatedElement;
  }

  if (!isAuthenticated && !allowGuest) {
    return unauthenticatedElement;
  }

  return <Outlet />;
}
