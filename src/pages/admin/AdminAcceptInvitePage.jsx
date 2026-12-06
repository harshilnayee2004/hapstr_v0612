import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { acceptAdminInvite, getAdminMe } from '@/lib/adminTeamApi';
import { toast } from '@/components/ui/use-toast';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import { adminDocumentTitle, DEFAULT_DOCUMENT_TITLE } from '@/features/admin/adminTitles';

export default function AdminAcceptInvitePage() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [params] = useSearchParams();
  const token = useMemo(() => params.get('token') || '', [params]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [pendingInvite, setPendingInvite] = useState(null);

  // Tab title (this page sits outside AdminLayout).
  useEffect(() => {
    document.title = adminDocumentTitle('/admin/accept-invite');
    return () => { document.title = DEFAULT_DOCUMENT_TITLE; };
  }, []);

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

  // Daisy 6 Dec: this page sits outside AdminLayout, so it fell back to the dark default theme
  // (amber-300 text, Inter). Now: light .ds surface, Manrope, one primary action per state.
  const Shell = ({ children }) => (
    <div className="workspace-light ds min-h-screen bg-ds-bg flex items-center justify-center px-4 py-12">
      <div className="ds-enter w-full max-w-md rounded-[16px] border border-ds-border bg-ds-surface p-6 shadow-ds-2 sm:p-8">
        <HapstrLogo height={32} variant="ink" to={HAPSTR_HOME_PATH} />
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );

  if (isLoadingAuth) {
    return (
      <div className="workspace-light ds min-h-screen flex items-center justify-center bg-ds-bg" role="status" aria-label="Loading">
        <Loader2 className="w-8 h-8 animate-spin text-ds-text-2" aria-hidden />
      </div>
    );
  }

  if (!isAuthenticated) {
    const next = `/admin/accept-invite${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    return (
      <Shell>
        <h1 className="text-[20px] font-bold leading-7 text-ds-text-1">Accept your admin invite</h1>
        <p className="mt-2 text-[14px] leading-5 text-ds-text-2">
          Sign in with the email address the invite was sent to, and we&apos;ll activate your access.
        </p>
        <Link to={`/login?redirect=${encodeURIComponent(next)}`} className="adm-btn adm-btn-primary adm-press mt-6 w-full">
          Sign in to continue
        </Link>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ds-surface-2 text-ds-text-1">
          <ShieldCheck className="h-5 w-5" aria-hidden />
        </span>
        <h1 className="text-[20px] font-bold leading-7 text-ds-text-1">Activate admin access</h1>
      </div>
      <p className="mt-4 text-[14px] leading-5 text-ds-text-2">
        Signed in as <span className="font-semibold text-ds-text-1">{user?.email}</span>.
        {pendingInvite ? ` Pending invite role: ${pendingInvite.accessRole}.` : ''}
      </p>

      {status === 'done' ? (
        <div className="mt-6 space-y-4">
          <p role="status" className="flex items-center gap-2 rounded-[12px] border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[14px] font-semibold text-[#15803D]">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Access activated.
          </p>
          <Link to="/admin" className="adm-btn adm-btn-primary adm-press w-full">
            Open the admin dashboard
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {error && <p role="alert" className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]">{error}</p>}
          {!token && (
            <p role="status" className="rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[14px] leading-5 text-[#92400E]">
              This link is missing its invite code. Open the invite link straight from your email.
            </p>
          )}
          <button
            type="button"
            disabled={!token || status === 'working'}
            onClick={handleAccept}
            className="adm-btn adm-btn-primary adm-press w-full"
          >
            {status === 'working' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
            Accept invite
          </button>
        </div>
      )}
    </Shell>
  );
}
