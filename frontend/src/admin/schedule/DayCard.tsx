import { useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../components/Icon';
import { formatPhone, timeRange } from '../../lib/format';
import {
  ATTENDANCE_STATUSES,
  type AttendanceStatus,
  MARKABLE_ATTENDANCE,
} from '../../shared/admin';
import { send, useAdminMutation } from '../ui/api';
import { Badge, ConfirmButton } from '../ui/parts';
import { ATTENDANCE_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import styles from './Schedule.module.css';
import type { DayShift } from './types';

type Person = DayShift['people'][number];
type Markable = (typeof MARKABLE_ATTENDANCE)[number];

const SHORT: Record<Markable, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  LEFT_EARLY: 'Left early',
  ABSENT_NOTICE: 'Absent, told us',
  NO_SHOW: 'No-show',
};

/**
 * One shift on one day: who is working, one-tap attendance, check times and notes, and
 * "Replace" from the standby list. Used by today's roster and the job's Attendance tab.
 */
export function DayCard({
  day,
  today,
  canMark,
  canApprove,
  showJob = true,
}: {
  day: DayShift;
  today: string;
  canMark: boolean;
  canApprove: boolean;
  showJob?: boolean;
}) {
  const future = day.shift.date > today;
  return (
    <section className={styles.day} aria-labelledby={`day-${day.shift.id}`}>
      <header className={styles.dayHead}>
        <div>
          {showJob ? (
            <h2 id={`day-${day.shift.id}`}>
              <Link to={`/admin/jobs/${day.job.id}?tab=attendance&date=${day.shift.date}`}>
                {day.job.title}
              </Link>
            </h2>
          ) : (
            <h2 id={`day-${day.shift.id}`}>{timeRange(day.shift.start, day.shift.end)}</h2>
          )}
          <p className={ui.muted}>
            {showJob && `${timeRange(day.shift.start, day.shift.end)} · `}
            {[day.job.client, day.job.siteAddress ?? day.job.district].filter(Boolean).join(' · ')}
          </p>
          {day.shift.notes && <p className={ui.muted}>{day.shift.notes}</p>}
        </div>
        <span className={`${ui.badge} ${ui[day.coverage.level]}`}>
          {day.coverage.confirmed} of {day.coverage.needed}
          {day.coverage.shortBy > 0 ? ` · short ${day.coverage.shortBy}` : ''}
        </span>
      </header>
      {day.people.length === 0 ? (
        <p className={ui.muted}>Nobody assigned to this day yet.</p>
      ) : (
        <ul className={styles.people}>
          {day.people.map((p) => (
            <PersonRow
              key={p.assignmentId}
              person={p}
              day={day}
              future={future}
              canMark={canMark}
              canApprove={canApprove}
            />
          ))}
        </ul>
      )}
      {day.standby.length > 0 && (
        <p className={ui.muted}>Standby: {day.standby.map((s) => s.candidate.name).join(', ')}</p>
      )}
    </section>
  );
}

function PersonRow({
  person: p,
  day,
  future,
  canMark,
  canApprove,
}: {
  person: Person;
  day: DayShift;
  future: boolean;
  canMark: boolean;
  canApprove: boolean;
}) {
  const mark = p.attendance;
  const [pending, setPending] = useState<AttendanceStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [checkIn, setCheckIn] = useState(mark?.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(mark?.checkOut ?? '');
  const [note, setNote] = useState(mark?.note ?? '');
  const [standbyId, setStandbyId] = useState(day.standby[0]?.assignmentId ?? '');
  const save = useAdminMutation(
    (v: { status: Markable; checkIn?: string; checkOut?: string; note?: string }) =>
      send('/attendance', 'PUT', {
        assignmentId: p.assignmentId,
        shiftId: day.shift.id,
        status: v.status,
        checkIn: v.checkIn ?? mark?.checkIn ?? null,
        checkOut: v.checkOut ?? mark?.checkOut ?? null,
        note: v.note ?? mark?.note ?? null,
      }),
  );
  const replace = useAdminMutation(
    (standbyAssignmentId: string) =>
      send('/attendance/replace', 'POST', {
        assignmentId: p.assignmentId,
        shiftId: day.shift.id,
        standbyAssignmentId,
      }),
    'Replacement added',
  );

  const locked = mark?.approved && !canApprove;
  const replaced = mark?.status === 'REPLACED';
  const shown = pending ?? mark?.status ?? null;
  const tap = (status: Markable) => {
    setPending(status);
    save.mutate({ status }, { onSettled: () => setPending(null) });
  };

  return (
    <li className={styles.person}>
      <div className={styles.personHead}>
        <span>
          <b>{p.candidate.name}</b>
          {p.role && <span className={ui.muted}> · {p.role}</span>}
          <br />
          <a className={ui.muted} href={`tel:${p.candidate.phone}`}>
            {formatPhone(p.candidate.phone)}
          </a>
        </span>
        <span className={ui.inline}>
          {shown && <Badge status={shown} labels={ATTENDANCE_STATUSES} tones={ATTENDANCE_TONE} />}
          {mark?.approved && <span className={`${ui.badge} ${ui.blue}`}>Approved</span>}
          {mark?.supervisorConfirmed && (
            <span className={`${ui.badge} ${ui.violet}`}>Site confirmed</span>
          )}
          {p.status === 'OFFERED' && (
            <span className={`${ui.badge} ${ui.amber}`}>Not confirmed</span>
          )}
        </span>
      </div>

      {canMark && !replaced && (
        <>
          {future ? (
            <p className={ui.muted}>Attendance can be marked on the day.</p>
          ) : locked ? (
            <p className={ui.muted}>Approved. A manager can change it.</p>
          ) : (
            <div
              className={styles.taps}
              role="group"
              aria-label={`Attendance for ${p.candidate.name}`}
            >
              {MARKABLE_ATTENDANCE.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`${styles.tap} ${styles[`tap_${s}`]}`}
                  aria-pressed={shown === s}
                  disabled={save.isPending}
                  onClick={() => tap(s)}
                >
                  {shown === s && <Icon name="check" size={16} />}
                  {SHORT[s]}
                </button>
              ))}
            </div>
          )}
          <div className={ui.inline}>
            {!future && !locked && (
              <button
                className={ui.linkBtn}
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((o) => !o)}
              >
                Times and note
              </button>
            )}
            {day.standby.length > 0 && !mark?.approved && (
              <span className={ui.inline}>
                <select
                  className={ui.compact}
                  aria-label={`Standby person to replace ${p.candidate.name}`}
                  value={standbyId}
                  onChange={(e) => setStandbyId(e.target.value)}
                >
                  {day.standby.map((s) => (
                    <option key={s.assignmentId} value={s.assignmentId}>
                      {s.candidate.name}
                    </option>
                  ))}
                </select>
                <ConfirmButton
                  className={ui.linkBtn}
                  label="Replace"
                  title={`Replace ${p.candidate.name} today?`}
                  message={
                    <p>
                      {day.standby.find((s) => s.assignmentId === standbyId)?.candidate.name} works
                      this day instead and is paid for it. {p.candidate.name} is marked replaced for
                      this day only.
                    </p>
                  }
                  confirmLabel="Replace"
                  onConfirm={() => replace.mutateAsync(standbyId)}
                />
              </span>
            )}
          </div>
          {open && (
            <form
              className={styles.times}
              onSubmit={(e) => {
                e.preventDefault();
                const status = (shown && shown !== 'REPLACED' ? shown : 'PRESENT') as Markable;
                save.mutate(
                  { status, checkIn: checkIn || undefined, checkOut: checkOut || undefined, note },
                  { onSuccess: () => setOpen(false) },
                );
              }}
            >
              <label>
                Check-in
                <input type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
              </label>
              <label>
                Check-out
                <input type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
              </label>
              <label className={styles.note}>
                Note
                <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
              </label>
              <button className={`btn ${ui.small}`} type="submit" disabled={save.isPending}>
                Save
              </button>
            </form>
          )}
        </>
      )}
      {replaced && <p className={ui.muted}>Replaced for this day.</p>}
      {mark?.note && !open && <p className={ui.muted}>Note: {mark.note}</p>}
    </li>
  );
}
