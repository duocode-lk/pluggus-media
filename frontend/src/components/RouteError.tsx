import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { isStaleBuild } from '../lib/staleBuild';
import { NotFoundPage } from '../pages/NotFoundPage';
import styles from './RouteError.module.css';

const RELOADED = 'pluggus:reloaded-for-update';

/**
 * Shown when a page fails to load or crashes. Inside a layout the header and menu stay, so
 * people can carry on elsewhere. After a new release, a missing page file reloads the site once.
 */
export function RouteError({ standalone = false }: { standalone?: boolean }) {
  const error = useRouteError();
  const stale = isStaleBuild(error);

  useEffect(() => {
    if (stale && !sessionStorage.getItem(RELOADED)) {
      sessionStorage.setItem(RELOADED, '1');
      window.location.reload();
    } else if (!stale && !isRouteErrorResponse(error)) {
      console.error(error);
    }
  }, [error, stale]);

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  return (
    <section className={`${styles.box} ${standalone ? styles.standalone : ''}`} role="alert">
      <h1>{stale ? 'A newer version is available' : 'Something went wrong'}</h1>
      <p>
        {stale
          ? 'The site was updated while this page was open. Reload to get the latest version.'
          : 'This page hit a problem. Reloading usually fixes it. If it keeps happening, let us know.'}
      </p>
      <div className={styles.actions}>
        <button
          className="btn pri"
          type="button"
          onClick={() => {
            sessionStorage.removeItem(RELOADED);
            window.location.reload();
          }}
        >
          Reload
        </button>
        <Link className="btn" to="/" reloadDocument>
          Go to the home page
        </Link>
      </div>
    </section>
  );
}
