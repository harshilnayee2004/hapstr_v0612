import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Inbox, RefreshCw, Search, X } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { csvFilename, downloadCsv, toCsv } from '@/lib/adminCsv';
import { formatUpdatedAt } from '@/lib/adminUpdatedAt';
import LoadError from '@/components/ds/LoadError';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

/*
 * Admin primitives — Daisy redesign, 6 Dec 2026.
 * Type: 12/14/16/20/28 only · spacing on the 8px grid · tokens from src/styles/design-tokens.css.
 * Ink #0F172A, text-2 #475569, text-3 #64748B, border #E2E8F0, surface #FFFFFF, bg #F8FAFC.
 */

/** Page title block: 20px (phone) / 28px (desktop) title, 14px line, 24px gap before content. */
export function AdminPageHeader({ title, description, actions = null, eyebrow = null, back = null }) {
  return (
    <header className="mb-6 flex shrink-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link
            to={back.to}
            className="adm-press mb-2 inline-flex items-center gap-1 text-[12px] font-semibold text-ds-text-2 hover:text-ds-text-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
            {back.label}
          </Link>
        ) : null}
        {eyebrow ? (
          <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-ds-text-3">{eyebrow}</p>
        ) : null}
        <h1 className="text-[20px] font-bold leading-7 tracking-[-0.01em] text-ds-text-1 sm:text-[28px] sm:leading-9">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-[72ch] text-[14px] leading-5 text-ds-text-2">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Plain section card: 16px (phone) / 24px (desktop) padding, 16px title. */
export function AdminSection({ title, description, actions = null, children, className = '', padded = true, as: Tag = 'section' }) {
  return (
    <Tag className={`adm-reveal rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1 ${padded ? 'p-4 sm:p-6' : ''} ${className}`}>
      {title || actions ? (
        <div className={`flex flex-wrap items-start justify-between gap-3 ${padded ? 'mb-4' : 'px-4 pt-4 sm:px-6 sm:pt-6 mb-4'}`}>
          <div className="min-w-0">
            {title ? <h2 className="text-[16px] font-semibold leading-6 text-ds-text-1">{title}</h2> : null}
            {description ? <p className="mt-1 max-w-[64ch] text-[14px] leading-5 text-ds-text-2">{description}</p> : null}
          </div>
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}

const KPI_TONE = {
  default: 'text-ds-text-1',
  primary: 'text-ds-text-1',
  success: 'text-ds-success',
  warning: 'text-ds-warn',
  danger: 'text-ds-error',
};

/** KPI: 12px label, 28px value (20px compact), 12px sub. */
export function AdminKpiCard({ label, value, sub, tone = 'default', compact = false }) {
  return (
    <div
      className={`rounded-[12px] border border-ds-border bg-ds-surface shadow-ds-1 ${
        compact ? 'p-4' : 'p-4 sm:p-6'
      }`}
    >
      <p className="truncate text-[12px] font-medium leading-4 text-ds-text-2">{label}</p>
      <p className={`num mt-2 font-bold tracking-tight ${compact ? 'text-[20px] leading-7' : 'text-[28px] leading-9'} ${KPI_TONE[tone] || KPI_TONE.default}`}>
        {value}
      </p>
      {sub ? <p className="mt-1 text-[12px] leading-4 text-ds-text-3">{sub}</p> : null}
    </div>
  );
}

const GREEN = 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]';
const AMBER = 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
const RED = 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]';
const BLUE = 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]';
const GREY = 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]';

/** Status pill: 12px/600, dot + label, AA colours (all ≥ 4.5:1 on their tint). */
export function AdminStatusBadge({ status, label }) {
  if (!status) return <span className="text-[12px] text-ds-text-3">—</span>; // Daisy: no empty grey pill
  const styles = {
    active: GREEN, healthy: GREEN, paid: GREEN, resolved: GREEN,
    invited: BLUE, assigned: BLUE,
    pending: AMBER, degraded: AMBER,
    suspended: RED, failed: RED, down: RED,
    open: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
    hidden: GREY, closed: GREY, deleted: GREY, draft: GREY, archived: GREY,
    unspecified: 'bg-white text-[#475569] border-dashed border-[#CBD5E1]',
  };
  const cls = styles[status] || GREY;
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-[12px] font-semibold capitalize leading-none ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden />
      {label || status}
    </span>
  );
}

/** Empty: 32px muted line icon, 16px title, 14px line, optional action. Never used for errors. */
export function AdminEmptyState({ title, description, compact = false, icon: Icon = Inbox, action = null }) {
  return (
    <div
      className={`ds-fade flex flex-col items-center rounded-[12px] border border-dashed border-[#CBD5E1] bg-ds-surface text-center ${
        compact ? 'px-4 py-6' : 'px-6 py-12'
      }`}
    >
      {Icon ? <Icon className={compact ? 'h-6 w-6' : 'h-8 w-8'} strokeWidth={1.5} style={{ color: '#94A3B8' }} aria-hidden /> : null}
      <p className={`mt-3 font-semibold text-ds-text-1 ${compact ? 'text-[14px]' : 'text-[16px]'}`}>{title}</p>
      {description ? (
        <p className="mx-auto mt-1 max-w-[44ch] text-[14px] leading-5 text-ds-text-2">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Error: honest failure card with Retry (wraps ds/LoadError). */
export function AdminErrorState({ title = "Couldn't load this page", body, onRetry, className = '' }) {
  return <LoadError title={title} body={body} onRetry={onRetry} className={className} />;
}

/** Inline banner for partial failures/notes above content. tone: warn | error | info */
export function AdminBanner({ tone = 'warn', children, action = null }) {
  const cls = {
    warn: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    error: 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]',
    info: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]',
  }[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`ds-fade flex flex-wrap items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-[14px] leading-5 ${cls}`}>
      <div className="min-w-0">{children}</div>
      {action}
    </div>
  );
}

/** KPI skeletons: same footprint as AdminKpiCard so nothing jumps on load. */
export function AdminSkeletonCards({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-[12px] border border-ds-border bg-ds-surface p-4 sm:p-6">
          <div className="ds-skel h-3 w-20" />
          <div className="ds-skel mt-3 h-7 w-16" />
          <div className="ds-skel mt-2 h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

/** Table skeleton rows (use inside a tbody). */
export function AdminSkeletonRows({ rows = 5, cols = 5 }) {
  return Array.from({ length: rows }).map((_, r) => (
    <tr key={r} aria-hidden data-skel="">
      {Array.from({ length: cols }).map((__, c) => (
        <td key={c} className="px-4 py-4" data-label="" data-label-fixed="">
          <div className="ds-skel h-3" style={{ width: `${c === 0 ? 70 : 40 + ((r + c) % 3) * 15}%` }} />
        </td>
      ))}
    </tr>
  ));
}

/**
 * Card wrapper for tables. Desktop: normal table. Phone (<640px): rows become stacked cards —
 * each <td> gets a data-label copied from its column <th> (presentation only, DOM attribute).
 */
export function AdminTableShell({ children, toolbar = null, flush = false }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const label = () => {
      root.querySelectorAll('table').forEach((table) => {
        const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent.replace(/[↑↓↕]/g, '').trim());
        table.querySelectorAll('tbody tr').forEach((tr) => {
          let col = 0;
          [...tr.children].forEach((td) => {
            const want = td.hasAttribute('colspan') ? '' : (heads[col] || '');
            if (td.getAttribute('data-label') !== want && !td.hasAttribute('data-label-fixed')) td.setAttribute('data-label', want);
            col += Number(td.getAttribute('colspan') || 1);
          });
        });
      });
    };
    label();
    if (typeof MutationObserver === 'undefined') return undefined;
    const mo = new MutationObserver(label);
    mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return (
    <div ref={ref} className={`adm-table-shell overflow-hidden bg-ds-surface ${flush ? '' : 'adm-reveal rounded-[12px] border border-ds-border shadow-ds-1'}`}>
      {toolbar ? <div className="border-b border-ds-divider px-4 py-3 sm:px-6">{toolbar}</div> : null}
      <div className="adm-scroll overflow-x-auto">{children}</div>
    </div>
  );
}

export function AdminBreadcrumbLink({ to, children }) {
  return (
    <Link to={to} className="adm-press inline-flex items-center gap-1 text-[14px] font-semibold text-ds-text-2 hover:text-ds-text-1">
      {children}
    </Link>
  );
}

/** Destructive / sensitive action with confirmation dialog. */
export function AdminConfirmButton({
  label,
  title,
  description,
  confirmLabel = 'Confirm',
  className = '',
  onConfirm,
  disabled = false,
  disabledReason = '',
}) {
  if (disabled) {
    return <AdminDisabledAction reason={disabledReason}><button type="button" disabled className={`adm-press ${className} opacity-50 cursor-not-allowed`}>{label}</button></AdminDisabledAction>;
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" className={`adm-press ${className}`}>{label}</button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function AdminTablePagination({ page, pageCount, total, pageSize, onPageChange }) {
  // Daisy polish: nothing to page through, so no "0–0 of 0 · Prev 1/1 Next" under an empty state.
  if (!total) return null;
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-ds-divider px-4 py-3 text-[12px] text-ds-text-2 sm:px-6">
      <span className="num">
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
          className="adm-btn adm-btn-sm adm-press"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Prev
        </button>
        <span className="num px-1">
          {page + 1} / {pageCount}
        </span>
        <button
          type="button"
          disabled={page >= pageCount - 1}
          onClick={() => onPageChange(page + 1)}
          className="adm-btn adm-btn-sm adm-press"
          aria-label="Next page"
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function AdminSortHeader({ label, sortKey, activeKey, sortDir, onSort }) {
  const active = activeKey === sortKey;
  const Icon = active ? (sortDir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      aria-label={`Sort by ${label}${active ? (sortDir === 'asc' ? ', ascending' : ', descending') : ''}`}
      className={`adm-press inline-flex items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.04em] ${active ? 'text-ds-text-1' : 'text-ds-text-2'} hover:text-ds-text-1`}
    >
      {label}
      <Icon className={`h-3 w-3 ${active ? '' : 'opacity-50'}`} aria-hidden />
    </button>
  );
}

/**
 * Search box for admin tables. Press "/" anywhere on the page to jump into it, Esc to clear it.
 * The shortcut is ignored while typing in another field or holding a modifier key.
 */
export function AdminSearchInput({ value, onChange, placeholder, label, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      const tag = t?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (!ref.current || ref.current.getClientRects().length === 0) return;
      e.preventDefault();
      ref.current.focus();
      ref.current.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className={`relative flex-1 ${className}`}>
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ds-text-3" aria-hidden />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }}
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts="/"
        className="adm-input pl-9 pr-16 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => { onChange(''); ref.current?.focus(); }}
          aria-label="Clear search"
          className="adm-press absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-[6px] text-ds-text-3 hover:bg-ds-surface-2 hover:text-ds-text-1 sm:right-1.5 sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <kbd
          aria-hidden
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-[4px] border border-ds-border px-1.5 text-[12px] leading-5 text-ds-text-3 md:block"
        >
          /
        </kbd>
      )}
    </div>
  );
}

/**
 * Downloads the rows currently in view (all pages, after search and filters) as a CSV file.
 * Built in the browser; nothing is sent or saved anywhere.
 */
export function AdminExportButton({ name, columns, rows, className = '' }) {
  const count = rows?.length || 0;
  return (
    <button
      type="button"
      disabled={count === 0}
      onClick={() => {
        try {
          const file = csvFilename(name);
          downloadCsv(file, toCsv(columns, rows));
          toast({ title: 'Export ready', description: `${count} ${count === 1 ? 'row' : 'rows'} saved to ${file}.` });
        } catch (err) {
          console.warn('[admin] export failed', err);
          toast({ title: 'Couldn\'t export', description: 'Nothing was downloaded. Try again.', variant: 'destructive' });
        }
      }}
      title={count === 0 ? 'Nothing to export' : `Download ${count} ${count === 1 ? 'row' : 'rows'} as CSV`}
      className={`adm-btn adm-btn-sm adm-press ${className}`}
    >
      <Download className="h-4 w-4" aria-hidden />
      Export CSV
    </button>
  );
}

/** "Updated 3 min ago" with a refresh button. Re-renders every 30 s so the wording stays true. */
export function AdminUpdatedAt({ updatedAt, onRefresh, refreshing = false }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const text = formatUpdatedAt(updatedAt, now);
  if (!text && !onRefresh) return null;
  return (
    <span className="inline-flex items-center gap-2 text-[12px] text-ds-text-2" data-testid="admin-updated-at">
      {text ? <span className="num">{text}</span> : null}
      {onRefresh ? (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          aria-label={refreshing ? 'Refreshing' : 'Refresh data'}
          title="Refresh data"
          className="adm-press flex h-10 w-10 items-center justify-center rounded-[6px] text-ds-text-2 hover:text-ds-text-1 sm:h-8 sm:w-8"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden />
        </button>
      ) : null}
    </span>
  );
}

/**
 * Disabled action with a real tooltip (Daisy polish, 8 Dec 2026). A disabled <button> can't take focus or
 * show a native title on touch, so the reason sits on a focusable wrapper: hover, keyboard focus and
 * screen readers all get it. Visual: ink bubble, 12px, 150ms fade (see .hk-tip in design-tokens.css).
 */
export function AdminDisabledAction({ reason, children, below = false, className = '' }) {
  if (!reason) return children;
  return (
    <span tabIndex={0} data-tip={reason} aria-label={reason} className={`hk-tip ${below ? 'hk-tip-below' : ''} ${className}`}>
      {children}
    </span>
  );
}

/** Shown in place of a disabled stub action: says plainly that nothing happens yet. */
export function notConnectedToast(what) {
  toast({ title: 'Not connected yet', description: `${what} is not wired to live data, so nothing was changed.` });
}
