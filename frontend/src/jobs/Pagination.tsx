import styles from './Pagination.module.css';

/** Previous / numbered / next. Shows up to 7 page numbers around the current one. */
export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const from = Math.max(1, Math.min(page - 3, pages - 6));
  const numbers = Array.from({ length: Math.min(7, pages) }, (_, i) => from + i);
  return (
    <nav className={styles.pager} aria-label="Pages">
      <button className="btn" type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <ol>
        {numbers.map((n) => (
          <li key={n}>
            <button
              type="button"
              aria-current={n === page ? 'page' : undefined}
              onClick={() => onChange(n)}
              aria-label={`Page ${n}`}
            >
              {n}
            </button>
          </li>
        ))}
      </ol>
      <button
        className="btn"
        type="button"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
