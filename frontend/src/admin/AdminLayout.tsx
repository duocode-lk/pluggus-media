import { useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { Icon } from '../components/Icon';
import { ThemeToggle } from '../layout/ThemeToggle';
import { type Permission, ROLES } from '../shared/permissions';
import styles from './AdminLayout.module.css';
import { useAuth } from './useAuth';
import { ADMIN_NAV, PHONE_TABS } from './nav';

/** Signed-in dashboard: navy sidebar on desktop, bottom tabs on phones. */
export function AdminLayout() {
  const auth = useAuth();
  const { pathname, search } = useLocation();
  const [more, setMore] = useState(false);
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setMore(false);
  }

  if (auth.status === 'signed-out') {
    return <Navigate to={`/admin/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  if (auth.status === 'error') {
    return (
      <div className={styles.center} role="alert">
        <p>We couldn&apos;t reach the server to check your sign-in.</p>
        <button className="btn" type="button" onClick={auth.retry}>
          Try again
        </button>
      </div>
    );
  }
  if (!auth.user) {
    return (
      <div className={styles.center} aria-busy="true">
        Loading…
      </div>
    );
  }

  const user = auth.user;
  const items = ADMIN_NAV.filter((i) =>
    (Array.isArray(i.permission) ? i.permission : [i.permission]).some((p: Permission) =>
      auth.can(p),
    ),
  );
  const links = (cls: string | undefined, list = items) =>
    list.map((i) => (
      <NavLink key={i.to} to={i.to} end={i.end} className={cls}>
        <Icon name={i.icon} size={20} />
        <span>{i.label}</span>
      </NavLink>
    ));

  // Phones: the first screens as tabs, the rest in a "More" menu when they don't all fit.
  const split = items.length > PHONE_TABS + 1;
  const tabs = split ? items.slice(0, PHONE_TABS) : items;
  const rest = split ? items.slice(PHONE_TABS) : [];
  const inRest = rest.some((i) => pathname.startsWith(i.to));

  return (
    <div className={styles.shell}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className={styles.side}>
        <Link to="/admin" className={styles.logo} aria-label="Pluggus Media dashboard">
          <img src="/logo.png" alt="" width={106} height={48} />
        </Link>
        <nav aria-label="Dashboard" className={styles.nav}>
          {links(styles.navLink)}
        </nav>
        <div className={styles.sideFoot}>
          <a className={styles.navLink} href="/" target="_blank" rel="noopener noreferrer">
            <Icon name="arrow" size={20} />
            <span>View website</span>
          </a>
          <NavLink
            to="/admin/account"
            className={styles.me}
            aria-label={`Your account: ${user.name}`}
          >
            <span className={styles.avatar} aria-hidden="true">
              {user.name.charAt(0)}
            </span>
            <span className={styles.who}>
              <b>{user.name}</b>
              <small>{ROLES[user.role]}</small>
            </span>
          </NavLink>
          <button className={styles.navLink} type="button" onClick={() => void auth.logout()}>
            <Icon name="logout" size={20} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className={styles.body}>
        <header className={styles.top}>
          <Link to="/admin" className={styles.topLogo} aria-label="Pluggus Media dashboard">
            <img src="/logo.png" alt="" width={88} height={40} />
          </Link>
          <div className={styles.topTools}>
            <ThemeToggle />
            <Link
              className={styles.iconBtn}
              to="/admin/account"
              aria-label={`Your account: ${user.name}`}
              title="Your account"
            >
              <Icon name="person" size={20} />
            </Link>
            <button
              className={styles.iconBtn}
              type="button"
              onClick={() => void auth.logout()}
              aria-label={`Sign out ${user.name}`}
              title="Sign out"
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
          <div className={styles.deskTools}>
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className={styles.main}>
          <Outlet />
        </main>
      </div>

      <nav aria-label="Dashboard" className={styles.tabs}>
        {links(styles.tab, tabs)}
        {split && (
          <button
            className={styles.tab}
            type="button"
            aria-expanded={more}
            aria-controls="more-menu"
            aria-current={inRest ? 'page' : undefined}
            onClick={() => setMore((m) => !m)}
          >
            <Icon name="more" size={20} />
            <span>More</span>
          </button>
        )}
        {more && (
          <div id="more-menu" className={styles.moreMenu}>
            {links(styles.navLink, rest)}
          </div>
        )}
      </nav>
    </div>
  );
}
