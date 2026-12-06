import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import type { ApiError } from '../../lib/api';
import type { Tone } from './tones';
import styles from './ui.module.css';

export function PageHead({
  title,
  sub,
  back,
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  back?: { to: string; label: string };
  children?: ReactNode;
}) {
  return (
    <div className={styles.head}>
      <div className={styles.headText}>
        {back && (
          <Link to={back.to} className={styles.back}>
            <Icon name="back" size={16} /> {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {sub && <p className={styles.sub}>{sub}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}

export function Badge<S extends string>({
  status,
  labels,
  tones,
}: {
  status: S;
  labels: Record<S, string>;
  tones: Record<S, Tone>;
}) {
  return <span className={`${styles.badge} ${styles[tones[status]]}`}>{labels[status]}</span>;
}

/** Loading, error and empty states for a query; renders children once data is there. */
export function Loaded<T>({
  query,
  children,
  what,
}: {
  query: {
    data?: T;
    isPending: boolean;
    isError: boolean;
    error: ApiError | null;
    refetch: () => unknown;
  };
  children: (data: T) => ReactNode;
  what: string;
}) {
  if (query.isError) {
    return (
      <div className={styles.panel} role="alert">
        <p>
          The {what} could not be loaded. {query.error?.message}
        </p>
        <button
          className="btn"
          type="button"
          onClick={() => void query.refetch()}
          style={{ marginTop: 12 }}
        >
          Try again
        </button>
      </div>
    );
  }
  if (query.isPending || query.data === undefined) {
    return (
      <div className={styles.panel} aria-busy="true">
        Loading {what}…
      </div>
    );
  }
  return <>{children(query.data)}</>;
}

export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  return (
    <nav className={styles.pager} aria-label="Pages">
      <span>
        {from}–{Math.min(total, page * pageSize)} of {total}
      </span>
      <button className="btn" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <button
        className="btn"
        type="button"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}

/** Asks before something that is hard to undo. */
export function ConfirmButton({
  label,
  title,
  message,
  confirmLabel,
  danger,
  disabled,
  onConfirm,
  className = 'btn',
}: {
  label: ReactNode;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  disabled?: boolean;
  onConfirm: () => Promise<unknown>;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // The mutation shows its own error toast.
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button className={className} type="button" disabled={disabled} onClick={() => setOpen(true)}>
        {label}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={title}>
        <div className={styles.confirmBody}>{message}</div>
        <div className={styles.dialogActions}>
          <button className="btn" type="button" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button
            className={`btn ${danger ? styles.danger : 'pri'}`}
            type="button"
            disabled={busy}
            onClick={() => void go()}
          >
            {busy ? 'Working…' : (confirmLabel ?? (typeof label === 'string' ? label : 'Confirm'))}
          </button>
        </div>
      </Dialog>
    </>
  );
}

/** Label/value pairs. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className={styles.facts}>
      {items
        .filter(([, v]) => v !== null && v !== undefined && v !== '')
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Select for a filter bar, with an "all" option. */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
  all = 'All',
}: {
  label: string;
  value: string;
  options: Record<string, string> | readonly string[];
  onChange: (v: string) => void;
  all?: string;
}) {
  const entries = Array.isArray(options)
    ? options.map((o: string) => [o, o] as const)
    : Object.entries(options as Record<string, string>);
  return (
    <label className={styles.filter}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {entries.map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Search box that applies on Enter or when it loses focus. */
export function SearchBox({
  value,
  onSearch,
  placeholder,
}: {
  value: string;
  onSearch: (q: string) => void;
  placeholder: string;
}) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value);
  }
  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(text.trim());
      }}
    >
      <Icon name="search" size={18} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() !== value && onSearch(text.trim())}
      />
    </form>
  );
}
