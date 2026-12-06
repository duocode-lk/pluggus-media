import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useParams } from 'react-router';
import { apiFetch, type ApiError } from '../lib/api';
import { longDate, time12, timeRange } from '../lib/format';
import { ATTENDANCE_STATUSES, type AttendanceStatus } from '../shared/admin';
import styles from './SupervisorPage.module.css';

interface SiteDay {
  date: string;
  expiresAt: string;
  confirmedAt: string | null;
  job: { title: string; client: string | null; district: string; siteAddress: string | null };
  shift: { start: string; end: string; peopleNeeded: number };
  people: {
    name: string;
    role: string | null;
    attendance: {
      status: AttendanceStatus;
      checkIn: string | null;
      checkOut: string | null;
      supervisorConfirmed: boolean;
    } | null;
  }[];
}

/** Keeps the link's page out of search engines and stops it leaking in Referer headers. */
function usePrivatePage() {
  useEffect(() => {
    const metas = [
      ['robots', 'noindex, nofollow'],
      ['referrer', 'no-referrer'],
    ].map(([name, content]) => {
      const m = document.createElement('meta');
      m.name = name ?? '';
      m.content = content ?? '';
      document.head.append(m);
      return m;
    });
    document.title = 'Site attendance · Pluggus Media';
    return () => metas.forEach((m) => m.remove());
  }, []);
}

/**
 * The page a client's site supervisor opens from the link Pluggus staff send them: who is
 * working today and how each was marked, with one button to confirm it. Names only.
 */
export function SupervisorPage() {
  usePrivatePage();
  const { token = '' } = useParams();
  const path = `/supervisor/${encodeURIComponent(token)}`;
  const qc = useQueryClient();
  const day = useQuery<SiteDay, ApiError>({
    queryKey: ['supervisor', token],
    queryFn: () => apiFetch<SiteDay>(path),
    retry: false,
  });
  const confirm = useMutation<unknown, ApiError>({
    mutationFn: () => apiFetch(`${path}/confirm`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['supervisor', token] }),
  });

  return (
    <main className={styles.page}>
      <img className={styles.logo} src="/logo.webp" alt="Pluggus Media" width={88} height={40} />
      {day.isPending ? (
        <p role="status">Loading…</p>
      ) : day.error ? (
        <div className={styles.card} role="alert">
          <h1>{day.error.status === 404 ? 'This link has expired' : 'Something went wrong'}</h1>
          <p>
            {day.error.status === 404
              ? 'Links work only for the day they were sent. Ask the Pluggus Media coordinator for a new one.'
              : day.error.message}
          </p>
        </div>
      ) : (
        <Day d={day.data} confirm={confirm} />
      )}
    </main>
  );
}

function Day({
  d,
  confirm,
}: {
  d: SiteDay;
  confirm: { mutate: () => void; isPending: boolean; error: ApiError | null };
}) {
  const marked = d.people.filter((p) => p.attendance).length;
  // Someone replaced for the day is listed (so the site sees the swap) but isn't counted as booked.
  const booked = d.people.filter((p) => p.attendance?.status !== 'REPLACED').length;
  return (
    <>
      <header className={styles.head}>
        <h1>{d.job.title}</h1>
        <p>
          {longDate(d.date)} · {timeRange(d.shift.start, d.shift.end)}
        </p>
        <p className={styles.mut}>
          {[d.job.client, d.job.siteAddress ?? d.job.district].filter(Boolean).join(' · ')}
        </p>
      </header>

      <ul className={styles.people}>
        {d.people.map((p, i) => (
          <li key={`${p.name}-${i}`}>
            <span>
              <b>{p.name}</b>
              {p.role && <span className={styles.mut}> · {p.role}</span>}
              {p.attendance?.checkIn && (
                <span className={styles.mut}>
                  {' '}
                  · {time12(p.attendance.checkIn)}
                  {p.attendance.checkOut && `–${time12(p.attendance.checkOut)}`}
                </span>
              )}
            </span>
            <span className={styles.status} data-status={p.attendance?.status ?? 'NONE'}>
              {p.attendance ? ATTENDANCE_STATUSES[p.attendance.status] : 'Not marked'}
            </span>
          </li>
        ))}
        {d.people.length === 0 && <li className={styles.mut}>Nobody is booked for this day.</li>}
      </ul>
      <p className={styles.mut}>
        {booked} booked of {d.shift.peopleNeeded} needed · {marked} marked so far
      </p>

      {d.confirmedAt ? (
        <p className={styles.done} role="status">
          ✓ You confirmed this list. Thank you.
        </p>
      ) : (
        <>
          <button
            className="btn pri"
            type="button"
            disabled={confirm.isPending || marked === 0}
            onClick={() => confirm.mutate()}
          >
            {confirm.isPending ? 'Confirming…' : 'Confirm this list is right'}
          </button>
          {marked === 0 && (
            <p className={styles.mut}>You can confirm once the coordinator has marked who came.</p>
          )}
        </>
      )}
      {confirm.error && (
        <p className="err" role="alert">
          {confirm.error.message}
        </p>
      )}
      <p className={styles.mut}>
        Something wrong? Tell the Pluggus Media coordinator on site. This link stops working{' '}
        {new Date(d.expiresAt).toLocaleString('en-GB', {
          timeZone: 'Asia/Colombo',
          day: 'numeric',
          month: 'short',
          hour: 'numeric',
          minute: '2-digit',
        })}
        .
      </p>
    </>
  );
}
