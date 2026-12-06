import { Link } from 'react-router-dom';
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

export function AdminPageHeader({ title, description, actions = null }) {
  return (
    <div className="mb-1 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between shrink-0">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description ? (
          <p className="mt-0.5 text-sm text-slate-500 leading-snug">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}

export function AdminKpiCard({ label, value, sub, tone = 'default', compact = false }) {
  const toneClass = {
    default: 'text-slate-900',
    primary: 'text-rose-600',
    success: 'text-emerald-600',
    warning: 'text-amber-600',
    danger: 'text-red-600',
  }[tone] || 'text-slate-900';

  return (
    <div
      className={`rounded-xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.02] ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3.5'
      }`}
    >
      <p className="text-[10px] text-slate-500 font-medium truncate">{label}</p>
      <p className={`font-bold mt-1 tabular-nums tracking-tight ${compact ? 'text-xl' : 'text-2xl'} ${toneClass}`}>
        {value}
      </p>
      {sub && <p className="text-[11px] text-slate-400 mt-1 leading-snug">{sub}</p>}
    </div>
  );
}

export function AdminStatusBadge({ status }) {
  const styles = {
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    invited: 'bg-sky-50 text-sky-700 border-sky-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    assigned: 'bg-violet-50 text-violet-700 border-violet-200',
    degraded: 'bg-amber-50 text-amber-700 border-amber-200',
    suspended: 'bg-red-50 text-red-700 border-red-200',
    failed: 'bg-red-50 text-red-700 border-red-200',
    down: 'bg-red-50 text-red-700 border-red-200',
    hidden: 'bg-slate-50 text-slate-500 border-slate-200',
    open: 'bg-rose-50 text-rose-700 border-rose-200',
    closed: 'bg-slate-50 text-slate-500 border-slate-200',
    deleted: 'bg-slate-50 text-slate-500 border-slate-200',
    draft: 'bg-slate-50 text-slate-600 border-slate-200',
    archived: 'bg-slate-50 text-slate-500 border-slate-200',
    unspecified: 'bg-white text-slate-500 border-dashed border-slate-300',
  };
  const cls = styles[status] || 'bg-slate-50 text-slate-500 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border capitalize ${cls}`}>
      {status}
    </span>
  );
}

export function AdminEmptyState({ title, description, compact = false }) {
  return (
    <div
      className={`rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-center ${
        compact ? 'px-4 py-5' : 'px-6 py-10'
      }`}
    >
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description && (
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-snug">{description}</p>
      )}
    </div>
  );
}

export function AdminSkeletonCards({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-16 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ))}
    </div>
  );
}

export function AdminTableShell({ children, toolbar = null }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm shadow-slate-900/[0.02]">
      {toolbar && <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">{toolbar}</div>}
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function AdminBreadcrumbLink({ to, children }) {
  return (
    <Link to={to} className="text-sm text-rose-600 hover:underline">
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
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" className={className}>{label}</button>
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
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-xs text-slate-500">
      <span>
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
          className="h-8 px-2.5 rounded-md border border-slate-200 bg-white disabled:opacity-40"
        >
          Prev
        </button>
        <span className="tabular-nums">
          {page + 1} / {pageCount}
        </span>
        <button
          type="button"
          disabled={page >= pageCount - 1}
          onClick={() => onPageChange(page + 1)}
          className="h-8 px-2.5 rounded-md border border-slate-200 bg-white disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function AdminSortHeader({ label, sortKey, activeKey, sortDir, onSort }) {
  const active = activeKey === sortKey;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-[10px] text-slate-500 hover:text-slate-800"
    >
      {label}
      <span className="opacity-70">{active ? (sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
    </button>
  );
}
