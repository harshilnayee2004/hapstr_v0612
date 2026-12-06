import { AlertTriangle, RotateCw } from 'lucide-react';

/**
 * Honest load-failure card (Daisy, 6 Dec 2026). Use instead of an empty state whenever a
 * list query errored, so "couldn't load" never reads as "you have nothing".
 * Tokens: --ds-border, --ds-error, --ds-text-1/2, --ds-r-12.
 */
export default function LoadError({
  title = "Couldn't load this page",
  body = 'Your data is safe. Check your connection and try again.',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={`rounded-[var(--ds-r-12,12px)] border border-[var(--ds-border,#E2E8F0)] bg-white px-4 py-8 text-center sm:px-6 ${className}`}
    >
      <AlertTriangle className="mx-auto h-5 w-5 text-[var(--ds-error,#B91C1C)]" strokeWidth={2} aria-hidden />
      <p className="mt-3 text-[15px] font-semibold text-[var(--ds-text-1,#0F172A)]">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[13px] leading-snug text-[var(--ds-text-2,#475569)]">{body}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--ds-border,#E2E8F0)] bg-white px-5 text-[14px] font-semibold text-[var(--ds-text-1,#0F172A)] transition-colors hover:bg-[var(--ds-surface-2,#F1F5F9)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-text-1,#0F172A)]"
        >
          <RotateCw className="h-4 w-4" aria-hidden />
          Retry
        </button>
      ) : null}
    </div>
  );
}
