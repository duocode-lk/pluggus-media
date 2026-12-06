import { Link } from 'react-router';
import { PageHero } from '../components/PageHero';
import { useSeo } from '../lib/seo';
import { ServicesSection } from '../sections/ServicesSection';
import styles from './InfoPages.module.css';

const DETAILS = [
  {
    id: 'part-time',
    title: 'Part-time job recruitment',
    text: 'We gather part-time openings from companies across Sri Lanka and share them with thousands of people through our WhatsApp groups, Facebook Page and job board. We screen everyone who applies and place the right people, for one day or for months.',
    points: [
      'One-day shifts, a few days, a week, a month, or ongoing',
      'Screened candidates, briefed before the first shift',
      'Attendance tracked shift by shift, with a supervisor link for your site',
      'Standby staff ready if someone cannot come',
    ],
    cta: ['/companies?need=PART_TIME_STAFF', 'Request part-time staff'],
  },
  {
    id: 'permanent',
    title: 'Permanent recruitment',
    text: 'Tell us about the role and the team. We source candidates, screen them, and introduce a shortlist of people who fit. You interview and choose; we follow up after the placement.',
    points: [
      'Sales, customer service, admin, design and more',
      'Shortlists within days',
      'Candidates from every district',
    ],
    cta: ['/companies?need=PERMANENT_STAFF', 'Submit a vacancy'],
  },
  {
    id: 'promotions',
    title: 'Promotional campaigns',
    text: 'Energetic, presentable promoters for sampling, in-store activations and roadshows. We recruit, brief and coordinate them, and report attendance every day of the campaign.',
    points: [
      'Supermarket sampling and in-store activations',
      'Island-wide roadshows',
      'Sinhala, Tamil and English speakers',
      'Daily attendance and campaign report',
    ],
    cta: ['/companies?need=PROMOTION', 'Plan a promotion'],
  },
  {
    id: 'events',
    title: 'Event management',
    text: 'Product launches, exhibitions, corporate days and campus events. We plan the run sheet, supply hosts, ushers and crew, and coordinate on the day.',
    points: [
      'Concept, plan and clear quotation',
      'Hosts, ushers, promoters and crew',
      'On-site coordinators',
      'Report with attendance and photos',
    ],
    cta: ['/events', 'See how we run events'],
  },
  {
    id: 'advertising',
    title: 'Advertising and marketing',
    text: 'Social media, digital and on-ground campaigns that put your brand in front of the right people, joined up with your promotions and events.',
    points: ['Social media campaigns', 'Digital advertising', 'On-ground brand activations'],
    cta: ['/companies?need=ADVERTISING', 'Request a proposal'],
  },
];

export function ServicesPage() {
  useSeo({
    title: 'Services',
    description:
      'Part-time and permanent recruitment, promotional campaigns, event management, and advertising and marketing in Sri Lanka.',
  });
  return (
    <>
      <PageHero eyebrow="Services" title="Five services, one dependable team">
        Use one, or combine them for a complete campaign from staffing to advertising.
      </PageHero>
      <ServicesSection showHead={false} />
      <section className="band">
        <div className="wrap">
          {DETAILS.map((d) => (
            <div className={styles.detail} key={d.id} id={d.id}>
              <div>
                <h2>{d.title}</h2>
                <p className="lede">{d.text}</p>
              </div>
              <div>
                <ul>
                  {d.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <Link className="btn pri" to={d.cta[0] ?? '/companies'}>
                  {d.cta[1]}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
