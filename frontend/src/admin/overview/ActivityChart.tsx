import { useState } from 'react';
import {
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import { shortDate } from '../../lib/format';
import styles from './Overview.module.css';
import type { ChartPoint } from './types';

/** Validated with the dataviz palette check (light on #fff, dark on #141a45). */
const SERIES = [
  { key: 'applications', label: 'Applications', color: 'var(--chart-1)' },
  { key: 'placements', label: 'Placements', color: 'var(--chart-2)' },
] as const;

const dayMonth = (key: string) => shortDate(key).split(' ').slice(1).join(' ');

function ChartTooltip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  return (
    <div className={styles.tip}>
      <b>{shortDate(String(label))}</b>
      {SERIES.map((s) => {
        const p = payload.find((x) => x.dataKey === s.key);
        return (
          <span key={s.key}>
            <i style={{ background: s.color }} aria-hidden="true" />
            {s.label} <b>{String(p?.value ?? 0)}</b>
          </span>
        );
      })}
    </div>
  );
}

/** Applications and placements per day for the last 30 days, with a table view. */
export function ActivityChart({ data }: { data: ChartPoint[] }) {
  const [asTable, setAsTable] = useState(false);
  const totals = SERIES.map((s) => data.reduce((n, d) => n + d[s.key], 0));
  const last = data.length - 1;

  return (
    <section className={`${styles.panel} ${styles.chartPanel}`} aria-labelledby="chart-title">
      <div className={styles.panelHead}>
        <div>
          <h2 id="chart-title">Applications and placements</h2>
          <p className={styles.panelSub}>
            Last 30 days · {totals[0]} applications, {totals[1]} placements
          </p>
        </div>
        <button className={styles.linkBtn} type="button" onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'Show chart' : 'Show as table'}
        </button>
      </div>
      <ul className={styles.legend}>
        {SERIES.map((s) => (
          <li key={s.key}>
            <i style={{ background: s.color }} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>
      {asTable ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Applications</th>
                <th scope="col">Placements</th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.date}>
                  <th scope="row">{shortDate(d.date)}</th>
                  <td>{d.applications}</td>
                  <td>{d.placements}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div
          className={styles.chart}
          role="img"
          aria-label={`Line chart: ${totals[0]} applications and ${totals[1]} placements in the last 30 days.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 12, right: 96, bottom: 0, left: -12 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis
                dataKey="date"
                tickFormatter={dayMonth}
                interval={6}
                tickLine={false}
                axisLine={{ stroke: 'var(--line)' }}
                tick={{ fill: 'var(--mut)', fontSize: 12 }}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--mut)', fontSize: 12 }}
                width={40}
              />
              <Tooltip
                content={ChartTooltip}
                cursor={{ stroke: 'var(--mut)', strokeWidth: 1, strokeDasharray: '4 4' }}
              />
              {SERIES.map((s) => (
                <Line
                  key={s.key}
                  type="linear"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--card)', fill: s.color }}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey={s.key}
                    content={({ x, y, index }) =>
                      index === last ? (
                        <text
                          x={Number(x) + 10}
                          y={Number(y)}
                          dy={4}
                          fill="var(--ink)"
                          fontSize={12.5}
                          fontWeight={600}
                        >
                          {s.label}
                        </text>
                      ) : null
                    }
                  />
                </Line>
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
