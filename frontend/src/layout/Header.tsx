import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Icon } from '../components/Icon';
import styles from './Header.module.css';
import { NAV } from './nav';
import { ThemeToggle } from './ThemeToggle';
import { useActiveSection } from './useActiveSection';

const SECTION_IDS = NAV.map((n) => n.section);

export function Header() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const [open, setOpen] = useState(false);
  const activeSection = useActiveSection(SECTION_IDS, isHome);

  // Close the menu on navigation and with Escape.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={`${styles.top} ${open ? styles.open : ''}`}>
      <div className={`wrap ${styles.bar}`}>
        <Link className="logo" to="/" aria-label="Pluggus Media home">
          <img
            src="/logo.webp"
            alt="Pluggus Media, Total Media Solutions"
            width={106}
            height={48}
          />
        </Link>
        <nav id="main-nav" className={styles.nav} aria-label="Main">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              aria-current={
                isHome ? (activeSection === item.section ? 'true' : undefined) : undefined
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className={styles.tools}>
          <ThemeToggle />
          <Link className={`btn pri ${styles.cta}`} to="/companies">
            Hire with us
          </Link>
          <button
            className={`${styles.iconBtn} ${styles.menu}`}
            type="button"
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'close' : 'menu'} size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}
