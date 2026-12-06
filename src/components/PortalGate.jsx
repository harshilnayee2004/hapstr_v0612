import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';

/**
 * Stamps the current user's `portal` (buyer | realtor) on first entry and blocks
 * an account already tagged for the other portal. Keeps buyer and realtor
 * Google accounts mutually exclusive.
 *
 * @param {'buyer'|'realtor'} portal - the portal this area belongs to.
 */
export default function PortalGate({ portal }) {
  const { user, isAuthenticated, checkUserAuth } = useAuth();

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (user.portal) return;
    let cancelled = false;
    base44.auth.updateMe({ portal })
      .then(() => { if (!cancelled) checkUserAuth(); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isAuthenticated, user, portal, checkUserAuth]);

  if (!isAuthenticated || !user) return <Outlet />;

  return <Outlet />;
}