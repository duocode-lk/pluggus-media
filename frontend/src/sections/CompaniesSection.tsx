import { Heading } from '../components/Heading';
import { CompanyRequestForm } from '../forms/CompanyRequestForm';
import type { ServiceNeed } from '../shared/constants';
import styles from './CompaniesSection.module.css';

const FLOW = [
  ['Send your request', 'A vacancy, a promotional campaign, an event or an advertising brief.'],
  ['We match and propose', 'A shortlist for jobs, or a plan with staffing and cost for services.'],
  [
    'You approve, we deliver',
    'We brief the people, coordinate on the day and send you the attendance and report.',
  ],
];

export function CompaniesSection({
  level = 2,
  initialNeed,
}: {
  level?: 1 | 2;
  initialNeed?: ServiceNeed;
}) {
  return (
    <section className="band" id="companies" aria-labelledby="companies-title">
      <div className="wrap two">
        <div>
          <Heading level={level} id="companies-title">
            For companies: hire staff or book a service
          </Heading>
          <p className="lede">
            Tell us what you need. Our team replies within one working day with candidates, a plan
            or a quotation.
          </p>
          <ol className={styles.flow}>
            {FLOW.map(([title, text], i) => (
              <li key={title}>
                <span className={styles.n}>{i + 1}</span>
                <b>{title}</b>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
        <CompanyRequestForm key={initialNeed} initialNeed={initialNeed} />
      </div>
    </section>
  );
}
