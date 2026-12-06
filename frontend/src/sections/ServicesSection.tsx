import { Link } from 'react-router';
import { Heading } from '../components/Heading';
import { Icon } from '../components/Icon';
import styles from './ServicesSection.module.css';

/** The five services as a bento grid, part-time recruitment as the large navy card. */
export function ServicesSection({
  level = 2,
  showHead = true,
}: {
  level?: 1 | 2;
  showHead?: boolean;
}) {
  return (
    <section
      className={`band ${styles.svc}`}
      id="services"
      aria-labelledby={showHead ? 'services-title' : undefined}
      aria-label={showHead ? undefined : 'Our services'}
    >
      <div className="wrap">
        {showHead && (
          <div className="sec-head">
            <div>
              <Heading level={level} id="services-title">
                Five services, one dependable team
              </Heading>
              <p className="lede">
                Use one, or combine them for a complete campaign from staffing to advertising.
              </p>
            </div>
            <Link className="btn dark" to="/companies">
              Talk to us
            </Link>
          </div>
        )}
        <div className={styles.bento}>
          <article className={`${styles.s} ${styles.big}`}>
            <span className={styles.ic}>
              <Icon name="person" size={26} />
            </span>
            <h3>Part-time job recruitment</h3>
            <p>
              We collect part-time openings from companies across Sri Lanka and share them through
              our WhatsApp groups, Facebook Page and job board. Interested people apply, we screen
              them and place them in suitable roles.
            </p>
            <ul>
              <li>One-day shifts to month-long assignments</li>
              <li>Screened candidates, briefed before day one</li>
              <li>Attendance tracked for every shift</li>
            </ul>
            <Link className="btn pri" to="/jobs?type=PART_TIME">
              Browse part-time jobs
            </Link>
          </article>
          <article className={styles.s}>
            <span className={styles.ic}>
              <Icon name="bag" size={24} />
            </span>
            <h3>Permanent recruitment</h3>
            <p>Sourcing, shortlisting and introducing candidates who fit the role and the team.</p>
            <Link to="/companies?need=PERMANENT_STAFF">Submit a vacancy →</Link>
          </article>
          <article className={`${styles.s} ${styles.o}`}>
            <span className={styles.ic}>
              <Icon name="megaphone" size={24} />
            </span>
            <h3>Promotional campaigns</h3>
            <p>Energetic young promoters for sampling, in-store activations and brand roadshows.</p>
            <Link to="/join">Become a promoter →</Link>
          </article>
          <article className={`${styles.s} ${styles.o}`}>
            <span className={styles.ic}>
              <Icon name="tent" size={24} />
            </span>
            <h3>Event management</h3>
            <p>Launches, exhibitions and corporate days, planned, staffed and run end to end.</p>
            <Link to="/events">See how we work →</Link>
          </article>
          <article className={styles.s}>
            <span className={styles.ic}>
              <Icon name="screen" size={24} />
            </span>
            <h3>Advertising and marketing</h3>
            <p>
              Social media, digital and on-ground campaigns that put your brand in front of people.
            </p>
            <Link to="/companies?need=ADVERTISING">Request a proposal →</Link>
          </article>
        </div>
      </div>
    </section>
  );
}
