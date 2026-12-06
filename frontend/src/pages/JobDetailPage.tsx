import { Link, useParams } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { ApplyForm } from '../forms/ApplyForm';
import { JobGrid } from '../jobs/JobGrid';
import {
  durationLabel,
  formatPhone,
  longDate,
  payLabel,
  timeRange,
  typeLabel,
  whenLabel,
} from '../lib/format';
import { API_URL } from '../lib/api';
import { useJob, useSettings } from '../lib/queries';
import { useSeo } from '../lib/seo';
import { jobEnquiry, waLink } from '../lib/whatsapp';
import { WORKING_DAYS } from '../shared/constants';
import styles from './JobDetailPage.module.css';
import { NotFoundPage } from './NotFoundPage';

/** Paragraphs from plain text with blank lines between them. */
const paragraphs = (text: string) => text.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>);

export function JobDetailPage() {
  const { slug = '' } = useParams();
  const { data, isPending, isError, error, refetch } = useJob(slug);
  const { data: settings } = useSettings();
  const job = data?.job;
  useSeo({
    title: job ? `${job.title}, ${job.district}` : 'Job',
    description: job
      ? `${typeLabel(job)} · ${durationLabel(job)} · ${payLabel(job)}. ${job.description.slice(0, 140)}`
      : undefined,
  });

  if (isError && error.status === 404) return <NotFoundPage what="job" />;
  if (isError) {
    return (
      <section className="band">
        <div className="wrap">
          <div className="empty" role="alert">
            <p>We couldn&apos;t load this job just now.</p>
            <button
              className="btn"
              type="button"
              onClick={() => void refetch()}
              style={{ marginTop: 12 }}
            >
              Try again
            </button>
          </div>
        </div>
      </section>
    );
  }
  if (isPending || !job) {
    return (
      <section className={styles.hero} aria-busy="true">
        <div className="wrap">
          <p>Loading job…</p>
        </div>
      </section>
    );
  }

  const hours = timeRange(job.shiftStart, job.shiftEnd);
  const facts: [IconName, string, string][] = [
    ['money', 'Pay', payLabel(job)],
    ['pin', 'Location', job.district],
    ['clock', 'Duration', durationLabel(job)],
    ['calendar', 'When', whenLabel(job)],
    ...(job.type !== 'PERMANENT'
      ? ([['list', 'Working days', WORKING_DAYS[job.workingDays]]] as [IconName, string, string][])
      : []),
    ...(hours ? ([['clock', 'Shift hours', hours]] as [IconName, string, string][]) : []),
    ...(job.closingDate
      ? ([['calendar', 'Apply by', longDate(job.closingDate)]] as [IconName, string, string][])
      : []),
  ];
  // The API's share page carries the job's preview tags for Facebook, then forwards to this page.
  const shareUrl = `${API_URL}/api/share/jobs/${job.slug}`;
  const whatsapp = settings?.contact.whatsapp;
  const jobsPhone = settings?.contact.jobsPhone;

  return (
    <>
      <section className={styles.hero}>
        <div className="wrap">
          <Link className={styles.back} to="/jobs">
            <Icon name="back" size={18} /> All jobs
          </Link>
          <div className={styles.headline}>
            <div>
              <span className={`tag tag-${job.type}`}>{typeLabel(job)}</span>
              <h1>{job.title}</h1>
              <p className={styles.sub}>
                {[job.companyLabel, job.district, durationLabel(job)].filter(Boolean).join(' · ')}
              </p>
            </div>
            <p className={styles.pay}>{payLabel(job)}</p>
          </div>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 'clamp(28px, 4vw, 48px)' }}>
        <div className={`wrap ${styles.layout}`}>
          <article className={styles.body}>
            <ul className={styles.facts}>
              {facts.map(([icon, label, value]) => (
                <li key={label}>
                  <Icon name={icon} size={18} />
                  <span>{label}</span>
                  <b>{value}</b>
                </li>
              ))}
            </ul>
            <h2>About the job</h2>
            {paragraphs(job.description)}
            {job.requirements && (
              <>
                <h2>Requirements</h2>
                {paragraphs(job.requirements)}
              </>
            )}
            <div className={styles.share}>
              {jobsPhone && (
                <a className="btn" href={`tel:${jobsPhone}`}>
                  <Icon name="phone" size={18} /> Call {formatPhone(jobsPhone)}
                </a>
              )}
              {whatsapp && (
                <a
                  className="btn wa"
                  href={waLink(whatsapp, jobEnquiry(job.title, job.district))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="chat" size={18} /> Ask on WhatsApp
                </a>
              )}
              <a
                className="btn"
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="share" size={18} /> Share on Facebook
              </a>
            </div>
          </article>

          <aside className={`panel bordered ${styles.apply}`} aria-labelledby="apply-title">
            <h2 id="apply-title">Apply for this job</h2>
            {job.acceptingApplications ? (
              <ApplyForm jobSlug={job.slug} />
            ) : (
              <p className="note" style={{ fontSize: 16 }}>
                This job is no longer taking applications. <Link to="/jobs">See open jobs</Link> or{' '}
                <Link to="/join">register</Link> for alerts.
              </p>
            )}
          </aside>
        </div>
      </section>

      {data.related.length > 0 && (
        <section className={`band ${styles.related}`} aria-labelledby="related-title">
          <div className="wrap">
            <h2 id="related-title" style={{ marginBottom: 24 }}>
              Similar jobs
            </h2>
            <JobGrid jobs={data.related} whatsapp={whatsapp} />
          </div>
        </section>
      )}
    </>
  );
}
