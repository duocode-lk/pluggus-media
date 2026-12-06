import { Link } from 'react-router';
import { Icon } from '../components/Icon';
import { durationLabel, payLabel, typeLabel, whenLabel } from '../lib/format';
import type { PublicJob } from '../lib/types';
import { jobEnquiry, waLink } from '../lib/whatsapp';
import styles from './JobCard.module.css';

export function JobCard({
  job,
  whatsapp,
  onApply,
}: {
  job: PublicJob;
  whatsapp?: string;
  onApply?: (job: PublicJob) => void;
}) {
  const href = `/jobs/${job.slug}`;
  return (
    <article className={styles.job}>
      <div className={styles.top}>
        <span className={`tag tag-${job.type}`}>{typeLabel(job)}</span>
        <span className={styles.pay}>{payLabel(job)}</span>
      </div>
      <h3>
        <Link to={href} className={styles.title}>
          {job.title}
        </Link>
      </h3>
      {job.companyLabel && <p className={styles.co}>{job.companyLabel}</p>}
      <div className={styles.facts}>
        <span>
          <Icon name="pin" size={15} />
          {job.district}
        </span>
        <span>
          <Icon name="clock" size={15} />
          {durationLabel(job)}
        </span>
      </div>
      <p className="note">{whenLabel(job)}</p>
      <div className={styles.acts}>
        {onApply ? (
          <button className="btn pri" type="button" onClick={() => onApply(job)}>
            Apply
          </button>
        ) : (
          <Link className="btn pri" to={href}>
            Apply
          </Link>
        )}
        {whatsapp && (
          <a
            className="btn wa"
            href={waLink(whatsapp, jobEnquiry(job.title, job.district))}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
        )}
      </div>
    </article>
  );
}
