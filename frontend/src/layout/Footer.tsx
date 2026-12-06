import { Link } from 'react-router';
import { useSettings } from '../lib/queries';
import { waLink } from '../lib/whatsapp';
import styles from './Footer.module.css';

export function Footer() {
  const { data } = useSettings();
  const whatsapp = data?.contact.whatsapp;
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        <div className={styles.grid}>
          <div>
            <Link
              className="logo"
              to="/"
              style={{ display: 'inline-block' }}
              aria-label="Pluggus Media home"
            >
              <img src="/logo.webp" alt="Pluggus Media" width={106} height={48} loading="lazy" />
            </Link>
            <p className={styles.about}>
              Recruitment, promotional staffing, events and advertising across Sri Lanka.
            </p>
          </div>
          <div>
            <h2>Explore</h2>
            <ul>
              <li>
                <Link to="/about">About us</Link>
              </li>
              <li>
                <Link to="/services">Services</Link>
              </li>
              <li>
                <Link to="/events">Event management</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Work with us</h2>
            <ul>
              <li>
                <Link to="/jobs">Find jobs</Link>
              </li>
              <li>
                <Link to="/join">Join our team</Link>
              </li>
              <li>
                <Link to="/companies">Hire staff</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Contact</h2>
            <ul>
              {whatsapp && (
                <li>
                  <a
                    href={waLink(whatsapp, 'Hi Pluggus Media')}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp us
                  </a>
                </li>
              )}
              <li>
                <Link to="/contact">Send a message</Link>
              </li>
              <li>
                <Link to="/privacy">Privacy notice</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className={styles.bottom}>
          <span>© {new Date().getFullYear()} Pluggus Media. Total Media Solutions.</span>
          <span>{data?.contact.address || 'Sri Lanka'}</span>
        </div>
      </div>
    </footer>
  );
}
