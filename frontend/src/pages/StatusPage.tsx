import { useQuery } from '@tanstack/react-query';
import { API_URL, apiFetch, type ApiError } from '../lib/api';
import styles from './StatusPage.module.css';

type Health = { status: string; database: string; latencyMs?: number; time: string };

/** Shows whether the website can reach the API and the API can reach the database. */
export function StatusPage() {
  const health = useQuery<Health, ApiError>({
    queryKey: ['health'],
    queryFn: () => apiFetch<Health>('/health'),
    retry: false,
  });

  const ok = health.data?.status === 'ok';
  return (
    <main className={`band ${styles.page}`}>
      <div className="wrap">
        <img className={styles.logo} src="/logo.webp" alt="Pluggus Media" width={106} height={48} />
        <h1 className={styles.title}>System status</h1>
        <p className="lede">
          Checks that the website can reach the API, and the API can reach its database.
        </p>

        <div className={styles.card} role="status" aria-live="polite">
          <span
            className={styles.dot}
            data-state={health.isPending ? 'pending' : ok ? 'ok' : 'error'}
            aria-hidden="true"
          />
          <div>
            <b>
              {health.isPending
                ? 'Checking…'
                : ok
                  ? 'Everything is working'
                  : health.error?.code === 'NETWORK'
                    ? 'The API cannot be reached'
                    : 'The API is up but the database is not'}
            </b>
            <p className="note">
              API: {API_URL}
              {health.data?.latencyMs !== undefined &&
                ` · database answered in ${health.data.latencyMs} ms`}
            </p>
          </div>
          <button
            className="btn"
            type="button"
            onClick={() => void health.refetch()}
            disabled={health.isFetching}
          >
            {health.isFetching ? 'Checking…' : 'Check again'}
          </button>
        </div>
      </div>
    </main>
  );
}
