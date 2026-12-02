import { useEffect } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2, X } from 'lucide-react';

export const Spinner = ({ className = 'h-5 w-5' }) => <Loader2 className={`animate-spin text-indigo-600 ${className}`} />;

export const PageLoader = ({ label = 'Loading...' }) => (
  <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-500" role="status">
    <Spinner className="h-6 w-6" /> {label}
  </div>
);

export const ErrorBox = ({ message, onRetry }) => (
  <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
    <div className="flex-1">{message}</div>
    {onRetry && <button className="btn-secondary btn-sm" onClick={onRetry}>Retry</button>}
  </div>
);

export const EmptyState = ({ title, hint, action, icon: Icon = Inbox }) => (
  <div className="card flex flex-col items-center px-6 py-14 text-center">
    <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-400"><Icon className="h-6 w-6" /></div>
    <h3 className="font-semibold">{title}</h3>
    {hint && <p className="mt-1 max-w-md text-sm text-slate-500">{hint}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

const TONES = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  sky: 'bg-sky-50 text-sky-600',
};
export const StatCard = ({ label, value, icon: Icon, tone = 'indigo', hint }) => (
  <div className="card flex items-center gap-4 p-5">
    {Icon && <div className={`rounded-xl p-3 ${TONES[tone]}`}><Icon className="h-6 w-6" /></div>}
    <div>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-2xl font-bold leading-tight">{value}</p>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  </div>
);

const BADGE = {
  gray: 'bg-slate-100 text-slate-700',
  green: 'bg-emerald-100 text-emerald-800',
  red: 'bg-red-100 text-red-800',
  amber: 'bg-amber-100 text-amber-800',
  blue: 'bg-sky-100 text-sky-800',
  indigo: 'bg-indigo-100 text-indigo-800',
};
export const Badge = ({ tone = 'gray', children }) => <span className={`badge ${BADGE[tone]}`}>{children}</span>;

const STATUS_TONE = {
  draft: 'gray', upcoming: 'blue', live: 'green', ended: 'amber',
  in_progress: 'blue', submitted: 'amber', evaluated: 'green',
  easy: 'green', medium: 'amber', hard: 'red',
  admin: 'red', teacher: 'indigo', student: 'blue', active: 'green', inactive: 'gray',
};
const STATUS_LABEL = { in_progress: 'In progress', submitted: 'Awaiting evaluation', evaluated: 'Evaluated' };
export const StatusBadge = ({ status }) => (
  <Badge tone={STATUS_TONE[status] || 'gray'}>{STATUS_LABEL[status] || String(status).replace(/^./, (c) => c.toUpperCase())}</Badge>
);

export function Modal({ open, title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`card max-h-[90vh] w-full overflow-y-auto ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          {onClose && <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>}
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export const ConfirmDialog = ({ open, title, message, confirmLabel = 'Confirm', danger = false, busy = false, onConfirm, onCancel }) => (
  <Modal
    open={open}
    title={title}
    onClose={busy ? undefined : onCancel}
    footer={(
      <>
        <button className="btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />} {confirmLabel}
        </button>
      </>
    )}
  >
    <div className="text-sm text-slate-600">{message}</div>
  </Modal>
);

export const Field = ({ label, error, hint, children, required }) => (
  <div>
    {label && <label className="label">{label}{required && <span className="text-red-500"> *</span>}</label>}
    {children}
    {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    {error && <p className="mt-1 text-xs text-red-600" role="alert">{error}</p>}
  </div>
);

export const Pagination = ({ page, pages, onChange }) => {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-3 text-sm text-slate-600">
      <button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="h-4 w-4" /> Prev</button>
      <span>Page {page} of {pages}</span>
      <button className="btn-secondary btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next <ChevronRight className="h-4 w-4" /></button>
    </div>
  );
};
