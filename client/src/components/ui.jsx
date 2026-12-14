import { useEffect } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, LoaderCircle, X } from "lucide-react";
import { humanize } from "../lib/constants.js";

const buttonStyles = {
  primary: "bg-accent text-white hover:bg-accent-hover focus-visible:ring-accent/30",
  secondary: "border border-line bg-panel-raised text-ink hover:bg-slate-100 focus-visible:ring-slate-300",
  ghost: "text-muted hover:bg-slate-100 hover:text-ink focus-visible:ring-slate-300",
  danger: "bg-danger text-white hover:bg-red-800 focus-visible:ring-danger/30",
};

export function Button({
  children,
  variant = "primary",
  icon: Icon,
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]} ${className}`}
      {...props}
    >
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className = "", ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-9 items-center justify-center rounded-lg text-muted transition hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-50 ${className}`}
      {...props}
    >
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[27px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function LoadingState({ label = "Loading..." }) {
  return (
    <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted" role="status">
      <LoaderCircle size={18} className="animate-spin text-accent" />
      {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-danger/15 bg-panel px-6 py-10 text-center">
      <AlertCircle size={22} className="text-danger" />
      <p className="mt-3 text-sm font-medium text-ink">Something went wrong</p>
      <p className="mt-1 max-w-md text-sm text-muted">{message}</p>
      {onRetry && <Button variant="secondary" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
        <span className="text-lg font-semibold">—</span>
      </div>
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }) {
  const style = status === "completed"
    ? "bg-positive-soft text-positive"
    : status === "in_progress" || status === "review"
      ? "bg-warning-soft text-warning"
      : status === "active"
        ? "bg-accent-soft text-accent"
        : status === "cancelled"
          ? "bg-danger-soft text-danger"
          : "bg-slate-100 text-slate-600";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>{humanize(status || "unknown")}</span>;
}

export function PriorityBadge({ priority }) {
  const style = priority === "urgent"
    ? "bg-danger-soft text-danger"
    : priority === "high"
      ? "bg-warning-soft text-warning"
      : priority === "medium"
        ? "bg-accent-soft text-accent"
        : "bg-slate-100 text-slate-600";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>{humanize(priority || "medium")}</span>;
}

const statIconStyles = {
  orange: "bg-accent-soft text-accent",
  blue: "bg-blue/10 text-blue",
  green: "bg-positive-soft text-positive",
  purple: "bg-purple/10 text-purple",
  cyan: "bg-cyan/10 text-cyan",
  red: "bg-danger-soft text-danger",
};

export function StatCard({ label, value, note, icon: Icon, tone = "orange" }) {
  return (
    <div className="rounded-xl border border-line bg-gradient-to-br from-panel to-panel-raised p-5 shadow-[0_12px_28px_rgba(0,0,0,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/25 hover:shadow-[0_16px_34px_rgba(0,0,0,0.2)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-ink">{value ?? "—"}</p>
          {note && <p className="mt-1 text-xs text-muted">{note}</p>}
        </div>
        {Icon && <span className={`flex size-10 items-center justify-center rounded-xl border border-white/5 ${statIconStyles[tone] || statIconStyles.orange}`}><Icon size={19} /></span>}
      </div>
    </div>
  );
}

export function Field({ label, error, hint, children, required = false, ...props }) {
  return (
    <label className="block" {...props}>
      <span className="field-label">
        {label}{required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

export function Modal({ open, onClose, title, description, children, size = "max-w-xl" }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-panel shadow-2xl sm:rounded-2xl ${size}`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-line bg-panel px-5 py-4 sm:px-6">
          <div>
            <h2 id="modal-title" className="text-lg font-semibold text-ink">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          <IconButton icon={X} label="Close dialog" onClick={onClose} />
        </div>
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </section>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  busy = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description} size="max-w-md">
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant={destructive ? "danger" : "primary"} onClick={onConfirm} disabled={busy}>
          {busy ? "Please wait..." : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function Pagination({ page, pages, total, onChange }) {
  const safePages = Math.max(1, pages || 1);
  return (
    <div className="flex flex-col gap-3 border-t border-line px-4 py-3 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
      <span>{total} {total === 1 ? "record" : "records"} · Page {page} of {safePages}</span>
      <div className="flex items-center gap-1">
        <IconButton icon={ChevronLeft} label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)} />
        <IconButton icon={ChevronRight} label="Next page" disabled={page >= safePages} onClick={() => onChange(page + 1)} />
      </div>
    </div>
  );
}
