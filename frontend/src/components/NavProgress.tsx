import { Outlet, useNavigation } from 'react-router';
import styles from './NavProgress.module.css';

/** A thin bar at the top while the next page's code loads. */
export function NavProgress() {
  const busy = useNavigation().state !== 'idle';
  return busy ? <div className={styles.bar} role="progressbar" aria-label="Loading page" /> : null;
}

/** Top of every route: the loading bar, then the page. */
export function RootLayout() {
  return (
    <>
      <NavProgress />
      <Outlet />
    </>
  );
}
