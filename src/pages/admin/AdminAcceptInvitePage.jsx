import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { acceptAdminInvite, getAdminMe } from '@/lib/adminTeamApi';
import { toast } from '@/components/ui/use-toast';
import HapstrLogo from '@/components/brand/HapstrLogo';

export default function AdminAcceptInvitePage() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [params] = useSearchParams();
  const token = useMemo(() => params.get('token') || '', [params]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [pendingInvite, setPendingInvite] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!isAuthenticated || isLoadingAuth) return;
      try {
        const me = await getAdminMe();
        if (cancelled) return;
        if (me?.member?.status === 'invited') setPendingInvite(me.member);
      } catch {
        /* ignore */
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isLoadingAuth]);

  const handleAccept = async () => {
    if (!token) {
      setError('This invite link is missing a token. Open the link from your email.');
      return;
    }
    setStatus('working');
    setError('');
    try {
      await acceptAdminInvite(token);
      setStatus('done');
      toast({ title: 'Welcome to HapSTR Admin', description: 'Your access is now active.' });
    } catch (err) {
      setStatus('idle');
      setError(err?.response?.data?.error || err.message || 'Could not accept invite');
    }
  };

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const next = `/admin/accept-invite${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 text-center space-y-4">
          <HapstrLogo height={36} variant="pink" className="mx-auto" />
          <h1 className="text-xl font-bold">Accept admin invite</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with the invited email address to activate your admin access.
          </p>
          <Link
            to={`/login?redirect=${encodeURIComponent(next)}`}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white"
          >
            Sign in to continue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-2xl border border-border/60 bg-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" />
          <h1 className="text-xl font-bold">Activate admin access</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Signed in as <span className="text-foreground font-medium">{user?.email}</span>.
          {pendingInvite ? ` Pending invite role: ${pendingInvite.accessRole}.` : ''}
        </p>

        {status === 'done' ? (
          <div className="space-y-3">
            <p className="text-sm text-emerald-400 font-medium">Access activated.</p>
            <Link
              to="/admin"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white"
            >
              Open Admin Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {error && <p className="text-sm text-destructive">{error}</p>}
            {!token && (
              <p className="text-sm text-amber-300">
                Open the invite link from your email so we can verify the token.
              </p>
            )}
            <button
              type="button"
              disabled={!token || status === 'working'}
              onClick={handleAccept}
              className="h-10 px-4 rounded-lg bg-primary text-white text-sm font-semibold disabled:opacity-40 inline-flex items-center gap-2"
            >
              {status === 'working' && <Loader2 className="w-4 h-4 animate-spin" />}
              Accept invite
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
