import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isPlatformAdmin } from '@/lib/adminAuth';
import { adminLocalPreviewEnabled } from '@/lib/adminLocalPreview';

export default function AdminRoute() {
  const { user, isLoadingAuth } = useAuth();
  const location = useLocation();

  // Same gate as production. Explicit local-only opt-in for screenshots:
  // VITE_ADMIN_LOCAL_PREVIEW=true on a DEV server at localhost (see adminLocalPreview.js).
  if (adminLocalPreviewEnabled()) {
    return <Outlet />;
  }

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!isPlatformAdmin(user)) return <Navigate to="/app" replace />;
  return <Outlet />;
}