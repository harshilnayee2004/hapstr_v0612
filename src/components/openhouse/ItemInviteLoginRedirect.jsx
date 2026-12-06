import { Navigate, useLocation } from 'react-router-dom';

export default function ItemInviteLoginRedirect() {
  const location = useLocation();
  return <Navigate to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`} replace />;
}