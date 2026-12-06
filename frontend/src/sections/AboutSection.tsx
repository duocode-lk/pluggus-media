import { type KeyboardEvent, useRef, useState } from 'react';
import { Heading } from '../components/Heading';
import styles from './AboutSection.module.css';
import { HOW_IT_WORKS } from './content';

type Audience = keyof typeof HOW_IT_WORKS;
const KEYS = Object.keys(HOW_IT_WORKS) as Audience[];

/** Tabs with arrow-key navigation (WAI-ARIA tabs pattern). */
export function HowItWorks() {
  const [active, setActive] = useState<Audience>('seekers');
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = KEYS.indexOf(active);
    const next =
      KEYS[(i + (e.key === 'ArrowRight' ? 1 : KEYS.length - 1)) % KEYS.length] ?? 'seekers';
    setActive(next);
    refs.current[next]?.focus();
  };
  return (
    <div className={styles.how}>
      <div className={styles.tabs} role="tablist" aria-label="How it works for" onKeyDown={onKey}>
        {KEYS.map((k) => (
          <button
            key={k}
            ref={(el) => {
              refs.current[k] = el;
            }}
            id={`tab-${k}`}
            role="tab"
            type="button"
            aria-selected={active === k}
            aria-controls="how-panel"
            tabIndex={active === k ? 0 : -1}
            onClick={() => setActive(k)}
          >
            {HOW_IT_WORKS[k].label}
          </button>
        ))}
      </div>
      <div id="how-panel" role="tabpanel" aria-labelledby={`tab-${active}`}>
        <ol className={styles.steps}>
          {HOW_IT_WORKS[active].steps.map(([title, text], i) => (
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
    </div>
  );
}

export function AboutSection({ level = 2 }: { level?: 1 | 2 }) {
  return (
    <section className={`band ${styles.about}`} id="about" aria-labelledby="about-title">
      <div className={`wrap ${styles.grid}`}>
        <div>
          <Heading level={level} id="about-title">
            The link between people who want work and companies that need them
          </Heading>
          <p className="lede">
            Pluggus Media finds job openings across many companies and shares them with our
            community through WhatsApp, Facebook and this website. When someone is interested, we
            connect them directly with the employer. For brands, we supply promotional staff, run
            events and deliver advertising and marketing.
          </p>
          <div className={styles.mission}>
            <b>Our mission</b>
            <p>
              To connect talented people with real opportunities and help businesses grow, by being
              the fastest and most dependable link between them.
            </p>
          </div>
        </div>
        <HowItWorks />
      </div>
    </section>
  );
}
