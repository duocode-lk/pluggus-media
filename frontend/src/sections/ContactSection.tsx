import { Heading } from '../components/Heading';
import { MessageForm } from '../forms/MessageForm';
import { formatPhone } from '../lib/format';
import { useSettings } from '../lib/queries';
import { waLink } from '../lib/whatsapp';
import styles from './ContactSection.module.css';

const SOCIAL = [
  ['facebook', 'Facebook'],
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['linkedin', 'LinkedIn'],
] as const;

export function ContactSection({ level = 2 }: { level?: 1 | 2 }) {
  const { data, isError } = useSettings();
  const c = data?.contact;
  return (
    <section className="band" id="contact" aria-labelledby="contact-title">
      <div className={`wrap ${styles.grid}`}>
        <div>
          <Heading level={level} id="contact-title">
            Let&apos;s talk
          </Heading>
          <p className="lede">
            WhatsApp is the fastest way to reach us. For company enquiries, email or the form works
            just as well.
          </p>
          {isError && (
            <p className="note" style={{ marginTop: 20 }}>
              Contact details could not be loaded. Please use the form.
            </p>
          )}
          {c && (
            <div className={styles.cards}>
              {c.whatsapp && (
                <a
                  className={`${styles.cc} ${styles.wa}`}
                  href={waLink(c.whatsapp, 'Hi Pluggus Media')}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>WhatsApp</span>
                  <b>{formatPhone(c.whatsapp)}</b>
                </a>
              )}
              {c.phone && (
                <a className={styles.cc} href={`tel:${c.phone}`}>
                  <span>Phone</span>
                  <b>{formatPhone(c.phone)}</b>
                </a>
              )}
              {c.jobsPhone && (
                <a className={styles.cc} href={`tel:${c.jobsPhone}`}>
                  <span>Job vacancies</span>
                  <b>{formatPhone(c.jobsPhone)}</b>
                </a>
              )}
              {c.email && (
                <a className={styles.cc} href={`mailto:${c.email}`}>
                  <span>Email</span>
                  <b>{c.email}</b>
                </a>
              )}
              {c.officeHours && (
                <div className={styles.cc}>
                  <span>Office hours</span>
                  <b>{c.officeHours}</b>
                </div>
              )}
            </div>
          )}
          {data && (
            <div className={styles.soc}>
              {SOCIAL.filter(([k]) => data.social[k]).map(([k, label]) => (
                <a
                  key={k}
                  className="btn"
                  href={data.social[k]}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>
        <MessageForm />
      </div>
    </section>
  );
}
