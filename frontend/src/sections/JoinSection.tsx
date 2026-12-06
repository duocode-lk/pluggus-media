import { Heading } from '../components/Heading';
import { Icon, type IconName } from '../components/Icon';
import { JoinForm } from '../forms/JoinForm';
import styles from './JoinSection.module.css';

const PERKS: [IconName, string, string][] = [
  ['money', 'Clear pay, agreed upfront', 'Daily or shift rates confirmed before every job.'],
  ['list', 'Briefing before you start', 'We explain the brand, the product and what to say.'],
  ['chat', 'Job alerts on WhatsApp', 'Tick the box and join the groups for your interests.'],
];

export function JoinSection({ level = 2 }: { level?: 1 | 2 }) {
  return (
    <section className={`band ${styles.join}`} id="join" aria-labelledby="join-title">
      <div className="wrap two">
        <div>
          <Heading level={level} id="join-title">
            Join our promotions and events team
          </Heading>
          <p className={`lede ${styles.lede}`}>
            Register once and we&apos;ll message you when a campaign or event matches your district
            and availability. Ideal for students and young people who want flexible, paid work.
          </p>
          <ul className={styles.perks}>
            {PERKS.map(([icon, title, text]) => (
              <li className={styles.perk} key={title}>
                <i>
                  <Icon name={icon} size={20} strokeWidth={2.2} />
                </i>
                <p>
                  <b>{title}</b>
                  {text}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <JoinForm titleId="join-form-title" />
      </div>
    </section>
  );
}
