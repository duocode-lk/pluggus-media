import type { ReactNode } from 'react';
import type { PublicJob } from '../lib/types';
import { JobCard } from './JobCard';
import styles from './JobGrid.module.css';

export function JobGrid({
  jobs,
  whatsapp,
  onApply,
  loading,
  error,
  onRetry,
  empty,
}: {
  jobs: PublicJob[] | undefined;
  whatsapp?: string;
  onApply?: (job: PublicJob) => void;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  empty?: ReactNode;
}) {
  if (error && !jobs) {
    return (
      <div className="empty" role="alert">
        <p>We couldn&apos;t load jobs just now.</p>
        {onRetry && (
          <button className="btn" type="button" onClick={onRetry} style={{ marginTop: 12 }}>
            Try again
          </button>
        )}
      </div>
    );
  }
  if (loading && !jobs) {
    return (
      <div className={styles.grid} aria-busy="true" aria-label="Loading jobs">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={styles.skeleton} />
        ))}
      </div>
    );
  }
  if (!jobs || jobs.length === 0)
    return <div className="empty">{empty ?? 'No jobs right now.'}</div>;
  return (
    <div className={styles.grid}>
      {jobs.map((job) => (
        <JobCard key={job.slug} job={job} whatsapp={whatsapp} onApply={onApply} />
      ))}
    </div>
  );
}
