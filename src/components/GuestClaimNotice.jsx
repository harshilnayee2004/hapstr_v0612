import { useState } from 'react';
import { Info, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { CLAIM_PENDING_MESSAGE } from '@/lib/guestClaimStatus';

const DISMISS_KEY = 'hapstr-claim-notice-dismissed';

/**
 * Calm one-line notice shown only while a guest folder could not yet be linked to the signed-in account.
 * The folders stay on this device; HapSTR retries on its own, and the buyer can retry now.
 */
export default function GuestClaimNotice() {
  const { isAuthenticated, guestClaimPending, retryGuestClaim } = useAuth();
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (!isAuthenticated || !guestClaimPending || dismissed) return null;

  const retry = async () => {
    setBusy(true);
    try {
      await retryGuestClaim?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="guest-claim-notice"
      className="hk-claim border-b border-[#E4DCD2] bg-[#FAF7F2] px-4 py-3 text-[#1A1A2E] md:px-8 md:py-2"
    >
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#1A1A2E] ring-1 ring-[#E4DCD2]" aria-hidden="true">
            <Info className="h-4 w-4" />
          </span>
          <p className="min-w-0 flex-1 text-[14px] leading-5">
            <span className="font-semibold">{CLAIM_PENDING_MESSAGE.title}.</span>{' '}
            <span className="text-[#5B5666]">{CLAIM_PENDING_MESSAGE.body}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 pl-11 md:pl-0">
          <button
            type="button"
            onClick={retry}
            disabled={busy}
            aria-busy={busy || undefined}
            className="hk-btn min-h-11 px-4 md:min-h-9"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            Try again
          </button>
          <button
            type="button"
            onClick={() => {
              try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
              setDismissed(true);
            }}
            className="hk-btn hk-btn-ghost min-h-11 md:min-h-9"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
