import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { shortDate } from '../../lib/format';
import { waLink } from '../../lib/whatsapp';
import { useAuth } from '../useAuth';
import { qs, send, useAdminMutation, useAdminQuery } from '../ui/api';
import { ConfirmButton, Loaded } from '../ui/parts';
import { useToast } from '../ui/toastContext';
import ui from '../ui/ui.module.css';
import { DayCard } from './DayCard';
import type { AttendanceDay } from './types';

/** The job's Attendance tab: one day at a time, approve the day, supervisor link. */
export function AttendanceTab({ jobId, jobTitle }: { jobId: string; jobTitle: string }) {
  const { can } = useAuth();
  const [search, setSearch] = useSearchParams();
  const asked = search.get('date') ?? undefined;
  const query = useAdminQuery<AttendanceDay>(`/jobs/${jobId}/attendance${qs({ date: asked })}`);
  const pick = (date: string) => {
    const next = new URLSearchParams(search);
    next.set('date', date);
    setSearch(next, { replace: true });
  };

  return (
    <Loaded query={query} what="attendance">
      {(d) =>
        !d.date ? (
          <p className="empty">This job has no shifts. Give it dates first.</p>
        ) : (
          <>
            <div className={ui.toolbar}>
              <label className={ui.filter}>
                <span>Day</span>
                <select value={d.date} onChange={(e) => pick(e.target.value)}>
                  {d.dates.map((x) => (
                    <option key={x} value={x}>
                      {shortDate(x)}
                      {x === d.today ? ' (today)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              {d.shift && can('pay.approve') && d.date <= d.today && (
                <ApproveDay jobId={jobId} day={d} />
              )}
              {d.shift && can('attendance.mark') && d.date >= d.today && (
                <SupervisorLink jobId={jobId} date={d.date} jobTitle={jobTitle} />
              )}
            </div>
            {d.shift ? (
              <DayCard
                day={d.shift}
                today={d.today}
                canMark={can('attendance.mark')}
                canApprove={can('pay.approve')}
                showJob={false}
              />
            ) : (
              <p className="empty">No shift on this day.</p>
            )}
          </>
        )
      }
    </Loaded>
  );
}

function ApproveDay({ jobId, day }: { jobId: string; day: AttendanceDay }) {
  const people = day.shift?.people ?? [];
  const waiting = people.filter((p) => p.attendance && !p.attendance.approved).length;
  const unmarked = people.filter((p) => !p.attendance).length;
  const approve = useAdminMutation(
    () =>
      send<{ approved: number }>(`/jobs/${jobId}/attendance/approve`, 'POST', { date: day.date }),
    (r) => `${r.approved} mark${r.approved === 1 ? '' : 's'} approved`,
  );
  return (
    <ConfirmButton
      className="btn pri"
      label={waiting ? `Approve day (${waiting})` : 'Day approved'}
      disabled={waiting === 0}
      title={`Approve ${shortDate(day.date ?? '')}?`}
      confirmLabel="Approve"
      message={
        <>
          <p>
            {waiting} mark{waiting === 1 ? '' : 's'} will count towards pay and client billing.
          </p>
          {unmarked > 0 && (
            <p className={ui.muted}>
              {unmarked} {unmarked === 1 ? 'person has' : 'people have'}n&apos;t been marked yet;
              you can approve them later.
            </p>
          )}
        </>
      }
      onConfirm={() => approve.mutateAsync(undefined)}
    />
  );
}

function SupervisorLink({
  jobId,
  date,
  jobTitle,
}: {
  jobId: string;
  date: string;
  jobTitle: string;
}) {
  const toast = useToast();
  const [link, setLink] = useState<{ url: string; date: string } | null>(null);
  const make = useAdminMutation(() =>
    send<{ url: string; expiresAt: string }>(`/jobs/${jobId}/supervisor-links`, 'POST', { date }),
  );
  const shown = link?.date === date ? link.url : null;
  const message = shown
    ? `Pluggus Media attendance for ${jobTitle} on ${shortDate(date)}. Please check and confirm: ${shown}`
    : '';
  return shown ? (
    <div className={ui.inline} style={{ flex: '1 1 100%' }}>
      <input
        readOnly
        value={shown}
        aria-label="Supervisor link"
        style={{ flex: 1, minWidth: 200 }}
        onFocus={(e) => e.target.select()}
      />
      <button
        className={`btn ${ui.small}`}
        type="button"
        onClick={() =>
          navigator.clipboard.writeText(shown).then(
            () => toast('Link copied'),
            () => toast('Copy failed. Select the link and copy it.', 'error'),
          )
        }
      >
        Copy
      </button>
      <a
        className={`btn ${ui.small} wa`}
        href={waLink('', message)}
        target="_blank"
        rel="noopener noreferrer"
      >
        Send on WhatsApp
      </a>
    </div>
  ) : (
    <button
      className="btn"
      type="button"
      disabled={make.isPending}
      onClick={() => make.mutate(undefined, { onSuccess: (r) => setLink({ url: r.url, date }) })}
    >
      Supervisor link
    </button>
  );
}
