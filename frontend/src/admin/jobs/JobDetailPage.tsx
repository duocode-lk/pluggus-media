import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { dateRange, formatLKR, longDate, shortDate, timeRange } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import {
  APPLICATION_STATUSES,
  JOB_STATUSES,
  JOB_TRANSITIONS,
  type JobStatus,
} from '../../shared/admin';
import { JOB_TYPES, PAY_SUFFIX, WORKING_DAYS } from '../../shared/constants';
import { durationLabel } from '../../shared/duration';
import { ApplicationsList } from '../applications/ApplicationsList';
import { PayTab } from '../pay/PayTab';
import { AssignTab } from '../schedule/AssignTab';
import { AttendanceTab } from '../schedule/AttendanceTab';
import { ScheduleTab } from '../schedule/ScheduleTab';
import { useAuth } from '../useAuth';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { Badge, ConfirmButton, Facts, Loaded, PageHead } from '../ui/parts';
import { APPLICATION_TONE, JOB_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import styles from './Jobs.module.css';
import type { AdminJob, JobDetail } from './types';

type Tab = 'overview' | 'applicants' | 'schedule' | 'assign' | 'attendance' | 'pay';

const ACTION: Record<JobStatus, string> = {
  DRAFT: 'Back to draft',
  OPEN: 'Publish',
  CLOSED: 'Close applications',
  FILLED: 'Mark as filled',
  COMPLETED: 'Mark as completed',
};
const CONFIRM: Partial<Record<JobStatus, string>> = {
  OPEN: 'The job will show on the website and people can apply.',
  CLOSED: 'The job leaves the website and no more applications are taken.',
  COMPLETED: 'Use this when the work is over. Shifts and attendance stay on record.',
  DRAFT: 'The job leaves the website until it is published again.',
};

export function JobDetailPage() {
  const { id = '' } = useParams();
  const query = useAdminQuery<JobDetail>(`/jobs/${id}`);
  useSeo({ title: query.data?.job.title ?? 'Job' });
  return (
    <Loaded query={query} what="job">
      {(d) => <JobView detail={d} />}
    </Loaded>
  );
}

function JobView({ detail }: { detail: JobDetail }) {
  const { job } = detail;
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const { can } = useAuth();
  const tabs: [Tab, string, boolean][] = [
    ['overview', 'Overview', true],
    ['applicants', 'Applicants', true],
    ['schedule', 'Schedule', true],
    ['assign', 'Assign', can('assignments.manage') && job.status !== 'COMPLETED'],
    ['attendance', 'Attendance', can('attendance.mark')],
    ['pay', 'Pay & billing', can('pay.approve')],
  ];
  const allowed = tabs.filter(([, , ok]) => ok).map(([k]) => k);
  const asked = search.get('tab') as Tab | null;
  const tab: Tab = asked && allowed.includes(asked) ? asked : 'overview';
  const setStatus = useAdminMutation(
    (status: JobStatus) => send(`/jobs/${job.id}/status`, 'POST', { status }),
    'Job updated',
  );
  const duplicate = useAdminMutation(
    () => send<{ id: string }>(`/jobs/${job.id}/duplicate`, 'POST'),
    'Copy saved as a draft',
  );
  const remove = useAdminMutation(
    () => send(`/jobs/${job.id}`, 'DELETE'),
    'Job deleted',
    `/jobs/${job.id}`,
  );
  const facebook = useAdminMutation(
    () => send<{ status: string }>(`/jobs/${job.id}/facebook`, 'POST'),
    (r) =>
      r.status === 'STUB_LOGGED'
        ? 'Facebook is off in this demo: the post text was saved below'
        : 'Posted to Facebook',
  );
  const totalApplications = Object.values(detail.applications).reduce((n, c) => n + (c ?? 0), 0);

  return (
    <>
      <PageHead
        title={job.title}
        back={{ to: '/admin/jobs', label: 'Jobs' }}
        sub={
          <>
            <Badge status={job.status} labels={JOB_STATUSES} tones={JOB_TONE} />{' '}
            {JOB_TYPES[job.type]} · {job.company?.name ?? 'Pluggus Media'} · {job.district}
          </>
        }
      >
        {JOB_TRANSITIONS[job.status].map((s) => (
          <ConfirmButton
            key={s}
            className={`btn ${s === 'OPEN' ? 'pri' : ''}`}
            label={job.status !== 'DRAFT' && s === 'OPEN' ? 'Reopen' : ACTION[s]}
            title={`${ACTION[s]}?`}
            message={
              <p>{CONFIRM[s] ?? `The job will be marked ${JOB_STATUSES[s].toLowerCase()}.`}</p>
            }
            onConfirm={() => setStatus.mutateAsync(s)}
          />
        ))}
        <Link className="btn" to={`/admin/jobs/${job.id}/edit`}>
          Edit
        </Link>
      </PageHead>

      <div className={ui.tabs} role="group" aria-label="Sections">
        {tabs
          .filter(([, , ok]) => ok)
          .map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => setSearch(k === 'overview' ? {} : { tab: k }, { replace: true })}
            >
              {label}
              {k === 'applicants' && <small>{totalApplications}</small>}
            </button>
          ))}
      </div>

      {tab === 'applicants' ? (
        <ApplicationsList jobId={job.id} />
      ) : tab === 'schedule' ? (
        <ScheduleTab jobId={job.id} />
      ) : tab === 'assign' ? (
        <AssignTab
          job={{
            id: job.id,
            title: job.title,
            district: job.district,
            siteAddress: job.siteAddress,
            payBasis: job.payBasis,
            hasClient: job.company !== null,
          }}
        />
      ) : tab === 'attendance' ? (
        <AttendanceTab jobId={job.id} jobTitle={job.title} />
      ) : tab === 'pay' ? (
        <PayTab jobId={job.id} />
      ) : (
        <div className={ui.grid2}>
          <div>
            <section className={ui.panel}>
              <h2>Details</h2>
              <JobFacts job={job} />
            </section>
            <section className={ui.panel}>
              <h2>Description</h2>
              <p className={ui.prose}>{job.description}</p>
              {job.requirements && (
                <>
                  <h2 style={{ marginTop: 16 }}>Requirements</h2>
                  <p className={ui.prose}>{job.requirements}</p>
                </>
              )}
            </section>
            <section className={ui.panel}>
              <h2>Next two weeks</h2>
              {detail.coverage.length === 0 ? (
                <p className={ui.muted}>No shifts in the next 14 days.</p>
              ) : (
                <ul className={styles.coverage}>
                  {detail.coverage.map((c) => (
                    <li key={c.shiftId} className={ui[c.level]}>
                      <span>{shortDate(c.date)}</span>
                      <b>
                        {c.confirmed} of {c.needed}
                      </b>
                      <span>{c.shortBy > 0 ? `Short by ${c.shortBy}` : 'Full'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          <div>
            <section className={ui.panel}>
              <h2>Applications</h2>
              {totalApplications === 0 ? (
                <p className={ui.muted}>None yet.</p>
              ) : (
                <div className={styles.counts}>
                  {Object.entries(detail.applications).map(([s, n]) => (
                    <Link key={s} to={`/admin/applications?jobId=${job.id}&status=${s}`}>
                      <Badge
                        status={s as keyof typeof APPLICATION_STATUSES}
                        labels={APPLICATION_STATUSES}
                        tones={APPLICATION_TONE}
                      />
                      {n}
                    </Link>
                  ))}
                </div>
              )}
              <p className={ui.muted} style={{ marginTop: 12 }}>
                {detail.placed} {detail.placed === 1 ? 'person' : 'people'} confirmed or completed.
              </p>
            </section>
            <section className={ui.panel}>
              <div className={ui.panelHead}>
                <h2>Facebook</h2>
                <button
                  className={`btn ${ui.small}`}
                  type="button"
                  disabled={job.status !== 'OPEN' || facebook.isPending}
                  onClick={() => facebook.mutate(undefined)}
                >
                  Post to Facebook
                </button>
              </div>
              {job.status !== 'OPEN' && <p className={ui.muted}>Publish the job first.</p>}
              {detail.facebookPosts.map((p) => (
                <div key={p.id} className={styles.post}>
                  <span className={ui.muted}>
                    {longDate(p.createdAt.slice(0, 10))} ·{' '}
                    {p.status === 'STUB_LOGGED' ? 'Not sent (demo)' : p.status}
                  </span>
                  <pre>{p.text}</pre>
                </div>
              ))}
            </section>
            {detail.fromRequests.length > 0 && (
              <section className={ui.panel}>
                <h2>From company request</h2>
                <ul className={ui.list}>
                  {detail.fromRequests.map((r) => (
                    <li key={r.id}>
                      <Link to={`/admin/requests?open=${r.id}`}>{r.companyName}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className={ui.panel}>
              <h2>More</h2>
              <div className={ui.actions}>
                {job.status === 'OPEN' && (
                  <a
                    className="btn"
                    href={`/jobs/${job.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View on website
                  </a>
                )}
                <button
                  className="btn"
                  type="button"
                  disabled={duplicate.isPending}
                  onClick={() =>
                    duplicate.mutate(undefined, {
                      onSuccess: (r) => void navigate(`/admin/jobs/${r.id}/edit`),
                    })
                  }
                >
                  Duplicate
                </button>
                <ConfirmButton
                  label="Delete"
                  title="Delete this job?"
                  danger
                  disabled={job.counts.assignments > 0}
                  message={
                    <p>
                      It disappears from the dashboard and the website. Applications stay with the
                      candidates.
                    </p>
                  }
                  onConfirm={() =>
                    remove.mutateAsync(undefined).then(() => navigate('/admin/jobs'))
                  }
                />
              </div>
              {job.counts.assignments > 0 && (
                <p className={ui.muted} style={{ marginTop: 10 }}>
                  Jobs with people assigned can&apos;t be deleted. Close or complete it instead.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}

function JobFacts({ job }: { job: AdminJob }) {
  return (
    <Facts
      items={[
        ['Pay', `${formatLKR(job.payRate)} ${PAY_SUFFIX[job.payBasis]}`],
        [
          'Client rate',
          job.clientRate === null
            ? null
            : `${formatLKR(job.clientRate)} ${PAY_SUFFIX[job.payBasis]}`,
        ],
        [
          'Dates',
          job.workingDays === 'CUSTOM'
            ? `${job.customDates.length} selected dates`
            : job.startDate
              ? dateRange(job.startDate, job.endDate)
              : 'Not set',
        ],
        ['Working days', WORKING_DAYS[job.workingDays]],
        ['Duration', durationLabel(job)],
        ['Shift', job.shiftStart ? timeRange(job.shiftStart, job.shiftEnd) : null],
        ['People per day', job.peoplePerDay],
        ['Site', job.siteAddress],
        ['Applications close', job.closingDate ? longDate(job.closingDate) : null],
        ['Owner', job.owner?.name],
        ['Featured', job.isFeatured ? 'Yes' : null],
        ['Published', job.publishedAt ? longDate(job.publishedAt.slice(0, 10)) : null],
      ]}
    />
  );
}
