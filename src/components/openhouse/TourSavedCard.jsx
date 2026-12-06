import { useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { enrollEmailDrip } from '@/lib/emailDrip';
import { recordInteraction } from '@/lib/trafficTracking';
import { track } from '@/lib/analytics';

/**
 * Post-first-action "tour saved" artifact for guests:
 * reopen link + email-to-self + soft Google CTA.
 */
export default function TourSavedCard({
  reopenPath,
  openHouseToken,
  albumAccessToken,
  onDismiss,
  onContinueGoogle,
}) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | saving | done | error
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  const absoluteReopen = (() => {
    if (!reopenPath) return '';
    if (typeof window === 'undefined') return reopenPath;
    if (reopenPath.startsWith('http')) return reopenPath;
    return `${window.location.origin}${reopenPath}`;
  })();

  const copyLink = async () => {
    if (!absoluteReopen) return;
    try {
      await navigator.clipboard.writeText(absoluteReopen);
      setCopied(true);
      recordInteraction('tour_saved_copy_link', { path: window.location.pathname });
      track('tour_saved_copy_link', { open_house_token: openHouseToken });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setMessage('Could not copy — long-press the link instead.');
    }
  };

  const shareLink = async () => {
    if (!absoluteReopen) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'My open house tour',
          text: 'Reopen my open house photos & notes on HapSTR:',
          url: absoluteReopen,
        });
        setShared(true);
        recordInteraction('tour_saved_share_link', { path: window.location.pathname });
        track('tour_saved_share_link', { open_house_token: openHouseToken });
        return;
      }
    } catch { /* user cancelled or unsupported */ }
    // Fallback: copy to clipboard
    try {
      await navigator.clipboard.writeText(absoluteReopen);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  const onEmailSubmit = async (e) => {
    e.preventDefault();
    const trimmed = String(email || '').trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setStatus('error');
      setMessage('Enter a valid email.');
      return;
    }
    setStatus('saving');
    setMessage('');
    try {
      recordInteraction('tour_saved_email_self', { path: window.location.pathname });
      track('tour_saved_email_self', { open_house_token: openHouseToken });
      await enrollEmailDrip({
        email: trimmed,
        sequence: 'guest_tour',
        reopenUrl: absoluteReopen,
        openHouseToken,
        albumAccessToken,
        sourcePath: typeof window !== 'undefined' ? window.location.pathname : undefined,
      });
      setStatus('done');
      setMessage('Sent — check your inbox for the reopen link.');
      setEmail('');
    } catch (err) {
      setStatus('error');
      setMessage(err?.message || 'Could not send. Try copying the link instead.');
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 p-4 sm:p-6 pointer-events-none">
      <div className="pointer-events-auto mx-auto max-w-lg rounded-2xl bg-white text-zinc-900 shadow-2xl border border-black/10 p-5">
        <p className="text-sm font-semibold">Your tour is saved on this device</p>
        <p className="text-sm text-zinc-600 mt-1">
          Reopen anytime with this link. Email it to yourself, or continue with Google to keep it across devices.
        </p>

        {reopenPath ? (
          <div className="mt-3 flex gap-2">
            <Link
              to={reopenPath}
              className="flex-1 truncate rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 hover:bg-zinc-100"
              onClick={() => {
                try {
                  recordInteraction('tour_saved_reopen_click', { path: window.location.pathname });
                } catch { /* ignore */ }
              }}
            >
              {absoluteReopen.replace(/^https?:\/\//, '')}
            </Link>
            <button
              type="button"
              onClick={copyLink}
              className="shrink-0 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold hover:bg-zinc-50"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={shareLink}
              className="shrink-0 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold hover:bg-zinc-50"
              title="Share via iMessage, email, or another app"
            >
              {shared ? 'Shared' : 'Share'}
            </button>
          </div>
        ) : null}

        <form onSubmit={onEmailSubmit} className="mt-3 flex flex-col sm:flex-row gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email link to myself"
            className="flex-1 rounded-xl border border-zinc-200 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#1A1A2E]/20"
            disabled={status === 'saving' || status === 'done'}
          />
          <button
            type="submit"
            disabled={status === 'saving' || status === 'done'}
            className="rounded-xl border border-zinc-200 text-sm font-semibold px-4 py-2.5 hover:bg-zinc-50 disabled:opacity-60"
          >
            {status === 'saving' ? 'Sending…' : status === 'done' ? 'Sent' : 'Email me'}
          </button>
        </form>
        {message ? (
          <p className={`mt-2 text-xs ${status === 'error' ? 'text-rose-600' : 'text-emerald-700'}`}>
            {message}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            className="flex-1 rounded-xl bg-[#1A1A2E] text-[#F6F1EA] text-sm font-semibold py-2.5 hover:bg-[#2A2A3C]"
            onClick={() => {
              try {
                recordInteraction('auth_prompt_accepted', { path: window.location.pathname });
              } catch { /* ignore */ }
              if (onContinueGoogle) {
                onContinueGoogle();
                return;
              }
              const returnTo = window.location.pathname + (window.location.search || '');
              base44.auth.loginWithProvider('google', returnTo);
            }}
          >
            Continue with Google
          </button>
          <button
            type="button"
            className="flex-1 rounded-xl border border-zinc-200 text-sm font-semibold py-2.5 hover:bg-zinc-50"
            onClick={() => {
              try {
                recordInteraction('auth_prompt_dismissed', { path: window.location.pathname });
              } catch { /* ignore */ }
              onDismiss?.();
            }}
          >
            Keep browsing
          </button>
        </div>
      </div>
    </div>
  );
}