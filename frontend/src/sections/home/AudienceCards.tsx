import { Link } from 'react-router';
import { Icon, type IconName } from '../../components/Icon';
import styles from './AudienceCards.module.css';

const CARDS: {
  to: string;
  icon: IconName;
  tone: 'peach' | 'ice';
  title: string;
  text: string;
  go: string;
}[] = [
  {
    to: '/jobs',
    icon: 'search',
    tone: 'peach',
    title: 'Job seekers',
    text: 'Part-time, promotional, event and permanent jobs. Apply in two minutes or message us on WhatsApp.',
    go: 'Browse jobs',
  },
  {
    to: '/companies?need=PERMANENT_STAFF',
    icon: 'briefcase',
    tone: 'ice',
    title: 'Employers',
    text: 'Send your vacancies and receive a shortlist of screened candidates for temporary or permanent roles.',
    go: 'Submit a vacancy',
  },
  {
    to: '/companies?need=PROMOTION',
    icon: 'megaphone',
    tone: 'peach',
    title: 'Brands and businesses',
    text: 'Promotional campaigns, event management and advertising, planned and staffed by one team.',
    go: 'Request a proposal',
  },
];

/** The three cards that overlap the foot of the hero. */
export function AudienceCards() {
  return (
    <div className={styles.aud}>
      <div className={`wrap ${styles.row}`}>
        {CARDS.map((c) => (
          <Link key={c.title} className={styles.card} to={c.to}>
            <span className={`${styles.ic} ${styles[c.tone]}`}>
              <Icon name={c.icon} size={24} />
            </span>
            <h2>{c.title}</h2>
            <p>{c.text}</p>
            <span className={styles.go}>{c.go} →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
