import { Link } from 'react-router';
import { Heading } from '../components/Heading';
import styles from './EventsSection.module.css';

const EVENT_STEPS = [
  ['Brief', 'Goals, audience, dates, venue and budget.'],
  ['Plan', 'Concept, run sheet, logistics and a clear quotation.'],
  ['Staff', 'Hosts, promoters, ushers and crew, selected and briefed.'],
  ['Run', 'On-site coordinators manage set-up, timing and people.'],
  ['Report', 'Attendance, photos and feedback after the event.'],
] as const;

const EVENT_KINDS = [
  'Product launches',
  'Brand roadshows',
  'In-store activations',
  'Exhibitions and trade stalls',
  'Corporate events',
  'Campus events',
  'Sampling drives',
];

/** Navy band with the dotted five-step event route. */
export function EventsSection({ level = 2 }: { level?: 1 | 2 }) {
  return (
    <section className={`band ${styles.ev}`} id="events" aria-labelledby="events-title">
      <div className="wrap">
        <div className="sec-head">
          <div>
            <Heading level={level} id="events-title">
              Event management, from brief to final report
            </Heading>
            <p className={`lede ${styles.lede}`}>
              We supply the plan, the people and the coordination, so your team can focus on guests
              and your brand.
            </p>
          </div>
          <Link className="btn pri" to="/companies?need=EVENT">
            Plan an event
          </Link>
        </div>
        <ol className={styles.route}>
          {EVENT_STEPS.map(([title, text], i) => (
            <li className={styles.stop} key={title}>
              <span className={styles.n}>{i + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <ul className={styles.kinds} aria-label="Events we run">
          {EVENT_KINDS.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
