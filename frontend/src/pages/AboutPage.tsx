import { Link } from 'react-router';
import { PageHero } from '../components/PageHero';
import { useSeo } from '../lib/seo';
import { HOW_IT_WORKS } from '../sections/content';
import styles from './InfoPages.module.css';

export function AboutPage() {
  useSeo({
    title: 'About us',
    description:
      'Pluggus Media connects people who want work with companies that need them, and gives brands promoters, events and advertising.',
  });
  return (
    <>
      <PageHero
        eyebrow="About Pluggus Media"
        title="The link between people who want work and companies that need them"
      >
        Recruitment, promotional staffing, events and advertising across Sri Lanka. Total Media
        Solutions.
      </PageHero>
      <section className="band">
        <div className={`wrap ${styles.split}`}>
          <div>
            <h2>Our background</h2>
            <p className="lede">
              Pluggus Media finds job openings across many companies and shares them with our
              community through WhatsApp groups, our Facebook Page and this website. When someone is
              interested, we screen them and connect them directly with the employer.
            </p>
            <p className="lede">
              Over time, brands began asking us for more than people: promoters for sampling drives,
              staff and coordination for launches, and campaigns to put their products in front of
              customers. Today we run all of that as one team.
            </p>
          </div>
          <div className={styles.missionCard}>
            <b>Our mission</b>
            <p>
              To connect talented people with real opportunities and help businesses grow, by being
              the fastest and most dependable link between them.
            </p>
          </div>
        </div>
      </section>
      <section className={`band ${styles.soft}`} aria-labelledby="how-title">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h2 id="how-title">How we work with each of you</h2>
              <p className="lede">Three audiences, one simple process for each.</p>
            </div>
          </div>
          <div className={styles.cols}>
            {Object.values(HOW_IT_WORKS).map((aud) => (
              <div className={styles.col} key={aud.label}>
                <h3>{aud.label}</h3>
                <ol>
                  {aud.steps.map(([title, text], i) => (
                    <li key={title}>
                      <span className={styles.n}>{i + 1}</span>
                      <div>
                        <b>{title}</b>
                        <p>{text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="band">
        <div className="wrap">
          <div className={styles.cta}>
            <h2>Ready to start?</h2>
            <div className={styles.ctaLinks}>
              <Link className="btn pri" to="/jobs">
                Find a job
              </Link>
              <Link className="btn" to="/join">
                Join our team
              </Link>
              <Link className="btn dark" to="/companies">
                Hire with us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
