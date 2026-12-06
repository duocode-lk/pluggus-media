import { useQuery } from '@tanstack/react-query';
import type { ApiError } from '../../lib/api';
import { apiFetch } from '../../lib/api';
import { longDate, timeRange } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { Icon } from '../../components/Icon';
import { ADMIN_KEY, useAuth } from '../useAuth';
import { ActivityChart } from './ActivityChart';
import styles from './Overview.module.css';
import type { Overview, TodayJob } from './types';

const greeting = () => {
  const h = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: 'Asia/Colombo',
    }).format(new Date()),
  );
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function Stat({
  label,
  value,
  hint,
  alert,
}: {
  label: string;
  value: string | number;
  hint?: string;
  alert?: boolean;
}) {
  return (
    <div className={`${styles.stat} ${alert ? styles.statAlert : ''}`}>
      <span className={styles.statLabel}>
        {alert && <Icon name="alert" size={16} />}
        {label}
      </span>
      <b className={styles.statValue}>{value}</b>
      {hint && <span className={styles.statHint}>{hint}</span>}
    </div>
  );
}

function CoveragePill({ job }: { job: TodayJob }) {
  const text = job.shortBy === 0 ? 'Full' : `Short by ${job.shortBy}`;
  return (
    <span className={`${styles.pill} ${styles[job.level]}`}>
      <Icon name={job.shortBy === 0 ? 'check' : 'alert'} size={15} />
      {text}
    </span>
  );
}

export function OverviewPage() {
  useSeo({ title: 'Overview' });
  const { user } = useAuth();
  const q = useQuery<Overview, ApiError>({
    queryKey: [ADMIN_KEY, 'overview'],
    queryFn: () => apiFetch('/admin/overview'),
    refetchInterval: 60_000,
  });

  return (
    <>
      <div className={styles.head}>
        <h1>
          {greeting()}, {user?.name.split(' ')[0]}
        </h1>
        <p className={styles.date}>{q.data ? longDate(q.data.today) : ' '}</p>
      </div>

      {q.isError && (
        <div className={styles.panel} role="alert">
          <p>The overview could not be loaded. {q.error.message}</p>
          <button
            className="btn"
            type="button"
            onClick={() => void q.refetch()}
            style={{ marginTop: 12 }}
          >
            Try again
          </button>
        </div>
      )}
      {q.isPending && <p aria-busy="true">Loading…</p>}

      {q.data && (
        <>
          <div className={styles.stats}>
            <Stat label="New applications" value={q.data.counts.newApplications} />
            <Stat
              label="New registrations"
              value={q.data.counts.newRegistrations}
              hint="Promoters, last 7 days"
            />
            <Stat label="New requests" value={q.data.counts.newRequests} hint="From companies" />
            <Stat label="New messages" value={q.data.counts.newMessages} />
            <Stat label="Open jobs" value={q.data.counts.openJobs} />
            <Stat
              label="Today's shifts"
              value={`${q.data.counts.todayConfirmed} / ${q.data.counts.todayNeeded}`}
              hint="People confirmed / needed"
              alert={q.data.counts.todayConfirmed < q.data.counts.todayNeeded}
            />
            <Stat
              label="Short shifts"
              value={q.data.counts.shortShiftsNext7Days}
              hint="Next 7 days"
              alert={q.data.counts.shortShiftsNext7Days > 0}
            />
            <Stat
              label="Attendance to approve"
              value={q.data.counts.awaitingApproval}
              alert={q.data.counts.awaitingApproval > 0}
            />
          </div>

          <div className={styles.grid}>
            <section className={styles.panel} aria-labelledby="today-title">
              <div className={styles.panelHead}>
                <div>
                  <h2 id="today-title">Today&apos;s jobs</h2>
                  <p className={styles.panelSub}>Shortest-staffed first</p>
                </div>
              </div>
              {q.data.todayJobs.length === 0 ? (
                <p className="empty">No shifts today.</p>
              ) : (
                <ul className={styles.jobs}>
                  {q.data.todayJobs.map((j) => (
                    <li key={j.jobId} className={styles.job}>
                      <div className={styles.jobMain}>
                        <b>{j.title}</b>
                        <span>{[j.client, j.site ?? j.district].filter(Boolean).join(' · ')}</span>
                      </div>
                      <span className={styles.jobTime}>{timeRange(j.start, j.end)}</span>
                      <span className={styles.jobCount}>
                        {j.confirmed}/{j.needed}
                      </span>
                      <CoveragePill job={j} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <ActivityChart data={q.data.chart} />
          </div>
        </>
      )}
    </>
  );
}
