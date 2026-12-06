import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Loader2 } from 'lucide-react';
import BuyerWorkspacePage from './BuyerWorkspacePage';
import BuyerAuthGate from '@/components/showcase/BuyerAuthGate';
import { findDemoShowcaseByToken, DEMO_SHOWCASES_QUERY_KEY, getDemoShowcases } from '@/lib/demoShowcaseOverrides';
import { placementSignature } from '@/lib/cesiumPlacement';
import { acceptClassicWorkspaceInvite } from '@/lib/classicWorkspaceApi';

/** Demo fallback when signed out. Includes a placeholder email for demo wallet/UI. */
const DEMO_GUEST_USER = { full_name: 'Guest', email: 'guest@demo.local' };
/** Live share-link browsing — no email/id so we skip BuyerLead + card wallet. */
const ANON_BROWSER_USER = { full_name: 'Guest' };

export default function FamilyWorkspace() {
  const { token } = useParams();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';
  const staticDemoShowcase = findDemoShowcaseByToken(token);
  const isDemoToken = Boolean(staticDemoShowcase);
  const { data: demoShowcases } = useQuery({
    queryKey: DEMO_SHOWCASES_QUERY_KEY,
    queryFn: getDemoShowcases,
    enabled: Boolean(staticDemoShowcase),
    staleTime: Infinity,
    initialData: getDemoShowcases,
  });
  const demoShowcase = demoShowcases?.find((s) => s.share_token === token) ?? staticDemoShowcase;
  const [showcase, setShowcase] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  /** True once we know who is viewing (signed-in user or anonymous browser). */
  const [canView, setCanView] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const refreshAuth = useCallback(async () => {
    const isAuth = await base44.auth.isAuthenticated();
    setIsSignedIn(isAuth);
    setCanView(true);
    if (isAuth) {
      const me = await base44.auth.me().catch(() => null);
      setCurrentUser(me);
    } else {
      setCurrentUser(isDemoToken ? DEMO_GUEST_USER : ANON_BROWSER_USER);
    }
  }, [isDemoToken]);

  useEffect(() => {
    (async () => {
      const isAuth = await base44.auth.isAuthenticated();
      if (isDemoToken) {
        setCanView(true);
        setIsSignedIn(isAuth);
        const me = await base44.auth.me().catch(() => null);
        setCurrentUser(me || DEMO_GUEST_USER);
        setCheckingAuth(false);
        return;
      }
      if (isAuth) {
        setIsSignedIn(true);
        setCanView(true);
        const me = await base44.auth.me().catch(() => null);
        setCurrentUser(me);
      } else {
        // Public share links support anonymous browse (map + listing details, read-only).
        setIsSignedIn(false);
        setCanView(true);
        setCurrentUser(ANON_BROWSER_USER);
      }
      setCheckingAuth(false);
    })();
  }, [isDemoToken, isPreview]);

  useEffect(() => {
    if (!isSignedIn || isPreview || isDemoToken) return;
    const inviteToken = searchParams.get('invite');
    if (!inviteToken) return;
    acceptClassicWorkspaceInvite(inviteToken).catch(() => {});
  }, [isSignedIn, isPreview, isDemoToken, searchParams]);

  useEffect(() => {
    if (!canView || !token) return;
    const load = async () => {
      if (demoShowcase) {
        setShowcase(demoShowcase);
        setLoading(false);
        return;
      }
      const results = await base44.entities.Showcase.filter({ share_token: token }, '-created_date', 1);
      if (!results || results.length === 0) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setShowcase(results[0]);
      setLoading(false);
    };
    load();
  }, [canView, token, placementSignature(demoShowcase)]);

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!canView) {
    return <BuyerAuthGate showcase={demoShowcase} onComplete={refreshAuth} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center px-4">
        <h1 className="font-display text-2xl font-bold text-foreground">Workspace Not Found</h1>
        <p className="text-muted-foreground mt-2">This link may have expired or been removed.</p>
      </div>
    );
  }

  return (
    <BuyerWorkspacePage showcase={showcase} currentUser={currentUser} token={token} />
  );
}