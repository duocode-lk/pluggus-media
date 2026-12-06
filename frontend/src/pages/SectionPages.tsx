import { Link, useSearchParams } from 'react-router';
import { isServiceNeed } from '../forms/needs';
import { useSeo } from '../lib/seo';
import { CompaniesSection } from '../sections/CompaniesSection';
import { ContactSection } from '../sections/ContactSection';
import { EventsSection } from '../sections/EventsSection';
import { JoinSection } from '../sections/JoinSection';
import styles from './InfoPages.module.css';

export function JoinPage() {
  useSeo({
    title: 'Join our team',
    description:
      'Register as promotional staff. Get WhatsApp alerts for paid promotions and events near you.',
  });
  return <JoinSection level={1} />;
}

export function CompaniesPage() {
  useSeo({
    title: 'For companies',
    description:
      'Hire permanent or part-time staff, or book promotions, events and advertising. We reply within one working day.',
  });
  const [params] = useSearchParams();
  const need = params.get('need');
  return <CompaniesSection level={1} initialNeed={isServiceNeed(need) ? need : undefined} />;
}

export function ContactPage() {
  useSeo({ title: 'Contact', description: 'WhatsApp, phone, email or send us a message.' });
  return <ContactSection level={1} />;
}

const EVENT_OFFER = [
  ['The plan', 'A run sheet, floor plan and logistics, with one clear quotation.'],
  ['The people', 'Hosts, ushers, promoters, registration staff and crew, chosen and briefed.'],
  [
    'The coordination',
    'A coordinator on site from set-up to pack-down, managing timing and staff.',
  ],
  ['The report', 'Attendance for every person, photos and feedback after the event.'],
];

export function EventsPage() {
  useSeo({
    title: 'Event management',
    description:
      'Product launches, roadshows, exhibitions and corporate events, planned, staffed and run end to end.',
  });
  return (
    <>
      <EventsSection level={1} />
      <section className="band" aria-labelledby="offer-title">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h2 id="offer-title">What you get</h2>
              <p className="lede">
                Everything from the first brief to the final report, from one team.
              </p>
            </div>
          </div>
          <div className={`${styles.cols} ${styles.four}`}>
            {EVENT_OFFER.map(([title, text]) => (
              <div className={styles.col} key={title}>
                <h3>{title}</h3>
                <p style={{ color: 'var(--mut)', marginTop: 8 }}>{text}</p>
              </div>
            ))}
          </div>
          <div className={styles.cta} style={{ marginTop: 32 }}>
            <h2>Planning an event?</h2>
            <Link className="btn pri" to="/companies?need=EVENT">
              Tell us about it
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
