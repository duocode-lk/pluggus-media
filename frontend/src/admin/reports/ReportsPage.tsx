import { formatLKR, longDate, shortDate } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { REPORTS, type ReportKind } from '../../shared/admin';
import { colomboToday } from '../../shared/age';
import { qs, useAdminQuery, useListParams } from '../ui/api';
import { DownloadButton } from '../ui/Download';
import { Loaded, PageHead } from '../ui/parts';
import ui from '../ui/ui.module.css';
import styles from './Reports.module.css';

type Kind = 'text' | 'int' | 'num' | 'money' | 'percent' | 'date';
type Value = string | number | null;
interface Report {
  kind: ReportKind;
  title: string;
  from: string;
  to: string;
  columns: { key: string; label: string; kind: Kind }[];
  rows: Record<string, Value>[];
  totals: Record<string, Value> | null;
  note: string;
  ownJobsOnly: boolean;
}

const KINDS = Object.keys(REPORTS) as ReportKind[];
const NUMERIC: Kind[] = ['int', 'num', 'money', 'percent'];

function cell(v: Value, kind: Kind): string {
  if (v === null || v === '') return '—';
  if (typeof v === 'number') {
    if (kind === 'money') return formatLKR(v);
    if (kind === 'percent') return `${v}%`;
    if (kind === 'num') return Number.isInteger(v) ? String(v) : v.toFixed(2);
    return v.toLocaleString('en');
  }
  if (kind === 'date') return shortDate(v);
  if (/^\d{4}-\d{2}$/.test(v)) {
    return new Date(`${v}-01T00:00:00Z`).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }
  return v;
}

/** Quick ranges ending today (Colombo). */
function presets(today: string): [string, string, string][] {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const monthsBack = (n: number) => {
    const t = m - n;
    const yy = t <= 0 ? y - 1 : y;
    return `${yy}-${String(t <= 0 ? t + 12 : t).padStart(2, '0')}-01`;
  };
  return [
    ['This month', monthsBack(0), today],
    ['Last 3 months', monthsBack(2), today],
    ['Last 6 months', monthsBack(5), today],
    ['This year', `${y}-01-01`, today],
  ];
}

export function ReportsPage() {
  useSeo({ title: 'Reports' });
  const { values, set } = useListParams(['kind', 'from', 'to'] as const);
  const kind: ReportKind = KINDS.includes(values.kind as ReportKind)
    ? (values.kind as ReportKind)
    : 'placements';
  const query = useAdminQuery<Report>(
    `/reports/${kind}${qs({ from: values.from, to: values.to })}`,
  );
  const today = colomboToday(new Date());
  const shown = query.data;

  return (
    <>
      <PageHead title="Reports" sub="Pick a report and a period. Every report downloads as CSV." />
      <div className={ui.toolbar}>
        <label className={ui.filter}>
          <span>Report</span>
          <select value={kind} onChange={(e) => set({ kind: e.target.value })}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {REPORTS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className={ui.filter}>
          <span>From</span>
          <input
            type="date"
            value={values.from || shown?.from || ''}
            max={values.to || today}
            onChange={(e) => set({ from: e.target.value })}
          />
        </label>
        <label className={ui.filter}>
          <span>To</span>
          <input
            type="date"
            value={values.to || shown?.to || ''}
            max={today}
            onChange={(e) => set({ to: e.target.value })}
          />
        </label>
      </div>
      <div className={styles.presets} role="group" aria-label="Quick periods">
        {presets(today).map(([label, from, to]) => (
          <button
            key={label}
            type="button"
            className={`btn ${ui.small}`}
            aria-pressed={shown?.from === from && shown.to === to}
            onClick={() => set({ from, to })}
          >
            {label}
          </button>
        ))}
      </div>

      <Loaded query={query} what="report">
        {(r) => (
          <section className={ui.panel}>
            <div className={ui.panelHead}>
              <div>
                <h2>{r.title}</h2>
                <p className={ui.muted}>
                  {longDate(r.from)} – {longDate(r.to)}
                  {r.ownJobsOnly && ' · only jobs you are in charge of'}
                </p>
              </div>
              <DownloadButton
                path={`/reports/${r.kind}.csv${qs({ from: r.from, to: r.to })}`}
                filename={`${r.kind}-${r.from}-to-${r.to}.csv`}
              />
            </div>
            {r.rows.length === 0 ? (
              <p className="empty">Nothing in this period.</p>
            ) : (
              // Focusable so keyboard users can scroll a wide table on a phone.
              <div className={styles.scroll} tabIndex={0} role="region" aria-label={r.title}>
                <table className={styles.report}>
                  <thead>
                    <tr>
                      {r.columns.map((c) => (
                        <th key={c.key} className={NUMERIC.includes(c.kind) ? styles.n : undefined}>
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {r.rows.map((row, i) => (
                      <tr key={i}>
                        {r.columns.map((c, j) => (
                          <td
                            key={c.key}
                            data-label={j === 0 ? '' : c.label}
                            className={NUMERIC.includes(c.kind) ? styles.n : undefined}
                          >
                            {cell(row[c.key] ?? null, c.kind)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {r.totals && (
                    <tfoot>
                      <tr>
                        {r.columns.map((c, j) => (
                          <td
                            key={c.key}
                            data-label={j === 0 ? '' : c.label}
                            className={NUMERIC.includes(c.kind) ? styles.n : undefined}
                          >
                            {c.key in (r.totals ?? {})
                              ? cell(r.totals?.[c.key] ?? null, c.kind)
                              : ''}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
            <p className={ui.muted} style={{ marginTop: 12 }}>
              {r.note}
            </p>
          </section>
        )}
      </Loaded>
    </>
  );
}
