import { Link } from 'react-router';
import { Compass } from '../sections/home/Compass';
import { useSeo } from '../lib/seo';
import styles from './NotFoundPage.module.css';

export function NotFoundPage({ what = 'page' }: { what?: 'page' | 'job' }) {
  useSeo({ title: what === 'job' ? 'Job not found' : 'Page not found' });
  return (
    <section className={styles.nf}>
      <div className={`wrap ${styles.grid}`}>
        <div>
          <p className={styles.code}>404</p>
          <h1>{what === 'job' ? "We couldn't find that job" : "This page doesn't exist"}</h1>
          <p className="lede">
            {what === 'job'
              ? 'It may have been filled or taken down. There are plenty of others.'
              : 'The link may be old or mistyped. Let us point you in the right direction.'}
          </p>
          <div className={styles.links}>
            <Link className="btn pri" to="/jobs">
              Browse jobs
            </Link>
            <Link className="btn ghost" to="/">
              Go to the home page
            </Link>
          </div>
        </div>
        <div className={styles.dial} aria-hidden="true">
          <Compass />
        </div>
      </div>
    </section>
  );
}
