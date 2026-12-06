import { useState } from 'react';
import { Link } from 'react-router';
import { Dialog } from '../../components/Dialog';
import { shortDate, timeRange } from '../../lib/format';
import {
  ASSIGNMENT_STATUSES,
  ATTENDANCE_STATUSES,
  type AssignmentStatus,
  MARKABLE_ATTENDANCE,
  SETTABLE_ASSIGNMENT_STATUSES,
} from '../../shared/admin';
import { useAuth } from '../useAuth';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { Loaded } from '../ui/parts';
import { ATTENDANCE_TONE, type Tone } from '../ui/tones';
import ui from '../ui/ui.module.css';
import styles from './Schedule.module.css';
import { ShiftDialog } from './ShiftDialog';
import type { Schedule, ScheduleRow, ScheduleShift } from './types';

const WINDOW = 14;

const STATE: Partial<Record<AssignmentStatus, { label: string; tone: Tone }>> = {
  CONFIRMED: { label: 'On', tone: 'blue' },
  COMPLETED: { label: 'On', tone: 'blue' },
  OFFERED: { label: 'Offered', tone: 'amber' },
  STANDBY: { label: 'Standby', tone: 'grey' },
};

/** Rows = people, columns = shift dates (two weeks at a time). */
export function ScheduleTab({ jobId }: { jobId: string }) {
  const query = useAdminQuery<Schedule>(`/jobs/${jobId}/schedule`);
  return (
    <Loaded query={query} what="schedule">
      {(s) =>
        s.shifts.length === 0 ? (
          <p className="empty">This job has no shifts. Give it dates first.</p>
        ) : (
          <Grid jobId={jobId} s={s} />
        )
      }
    </Loaded>
  );
}

function Grid({ jobId, s }: { jobId: string; s: Schedule }) {
  const { can } = useAuth();
  const firstUpcoming = s.shifts.findIndex((x) => x.date >= s.today);
  const [from, setFrom] = useState(() =>
    Math.max(0, (firstUpcoming === -1 ? s.shifts.length : firstUpcoming) - 2),
  );
  const [editShift, setEditShift] = useState<ScheduleShift | null>(null);
  const [cell, setCell] = useState<{ row: ScheduleRow; shift: ScheduleShift } | null>(null);
  const shown = s.shifts.slice(from, from + WINDOW);
  const status = useAdminMutation(
    (v: { id: string; status: AssignmentStatus }) =>
      send(`/assignments/${v.id}`, 'PATCH', { status: v.status }),
    'Assignment updated',
  );
  const visible = s.rows.filter((r) => !['DECLINED', 'CANCELLED'].includes(r.status));
  const hidden = s.rows.length - visible.length;
  const [showAll, setShowAll] = useState(false);
  const rows = showAll ? s.rows : visible;

  return (
    <>
      <div className={ui.toolbar}>
        <button
          className="btn"
          type="button"
          disabled={from === 0}
          onClick={() => setFrom(Math.max(0, from - 7))}
        >
          ← Earlier
        </button>
        <span className={ui.muted}>
          {shortDate(shown[0]?.date ?? s.today)} – {shortDate(shown.at(-1)?.date ?? s.today)} ·{' '}
          {s.shifts.length} shifts in all
        </span>
        <button
          className="btn"
          type="button"
          disabled={from + WINDOW >= s.shifts.length}
          onClick={() => setFrom(Math.min(Math.max(0, s.shifts.length - WINDOW), from + 7))}
        >
          Later →
        </button>
        {hidden > 0 && (
          <label className={ui.inline} style={{ margin: 0, fontWeight: 500 }}>
            <input
              type="checkbox"
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
              style={{ width: 18, minHeight: 0 }}
            />
            Show declined and cancelled ({hidden})
          </label>
        )}
      </div>
      <div className={styles.gridWrap}>
        <table className={styles.grid}>
          <thead>
            <tr>
              <th className={styles.who} scope="col">
                Person
              </th>
              {shown.map((sh) => (
                <th
                  key={sh.id}
                  scope="col"
                  className={sh.date === s.today ? styles.isToday : undefined}
                >
                  <button
                    className={styles.dateBtn}
                    type="button"
                    onClick={() => setEditShift(sh)}
                    aria-label={`${shortDate(sh.date)}, ${sh.coverage.confirmed} of ${sh.coverage.needed} confirmed. Change this shift`}
                  >
                    <span>{shortDate(sh.date)}</span>
                    <span className={`${ui.badge} ${ui[sh.coverage.level]}`}>
                      {sh.coverage.confirmed}/{sh.coverage.needed}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td className={styles.who} colSpan={shown.length + 1}>
                  Nobody on this job yet. Use the Assign tab.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.assignmentId}>
                <th scope="row" className={styles.who}>
                  <Link to={`/admin/candidates/${r.candidate.id}`}>{r.candidate.name}</Link>
                  <div className={ui.muted}>
                    {r.allDays
                      ? 'All days'
                      : `${r.shiftIds.length} day${r.shiftIds.length === 1 ? '' : 's'}`}
                    {r.role && ` · ${r.role}`}
                  </div>
                  {can('assignments.manage') && r.status !== 'REPLACED' ? (
                    <select
                      className={ui.compact}
                      aria-label={`Status for ${r.candidate.name}`}
                      value={r.status}
                      onChange={(e) =>
                        status.mutate({
                          id: r.assignmentId,
                          status: e.target.value as AssignmentStatus,
                        })
                      }
                      style={{ marginTop: 4 }}
                    >
                      {SETTABLE_ASSIGNMENT_STATUSES.map((k) => (
                        <option key={k} value={k}>
                          {ASSIGNMENT_STATUSES[k]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className={ui.muted}>{ASSIGNMENT_STATUSES[r.status]}</div>
                  )}
                </th>
                {shown.map((sh) => (
                  <td key={sh.id} className={sh.date === s.today ? styles.isToday : undefined}>
                    <Cell row={r} shift={sh} onOpen={() => setCell({ row: r, shift: sh })} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.legend} aria-hidden="true">
        <span>
          <i className={ui.blue} /> Confirmed
        </span>
        <span>
          <i className={ui.amber} /> Offered, late or left early
        </span>
        <span>
          <i className={ui.green} /> Present
        </span>
        <span>
          <i className={ui.red} /> No-show
        </span>
        <span>
          <i className={ui.grey} /> Standby, absent with notice, replaced
        </span>
      </div>
      {editShift && <ShiftDialog shift={editShift} onClose={() => setEditShift(null)} />}
      {cell && <CellDialog jobId={jobId} today={s.today} {...cell} onClose={() => setCell(null)} />}
    </>
  );
}

function Cell({
  row,
  shift,
  onOpen,
}: {
  row: ScheduleRow;
  shift: ScheduleShift;
  onOpen: () => void;
}) {
  const on = row.shiftIds.includes(shift.id);
  const mark = row.attendance[shift.id];
  const state = STATE[row.status];
  const label = mark ? ATTENDANCE_STATUSES[mark.status] : on && state ? state.label : on ? '—' : '';
  const tone = mark ? ATTENDANCE_TONE[mark.status] : on && state ? state.tone : null;
  return (
    <button
      type="button"
      className={`${styles.cell} ${tone ? ui[tone] : styles.off}`}
      onClick={onOpen}
      aria-label={`${row.candidate.name}, ${shortDate(shift.date)}: ${label || 'not working'}`}
      title={mark?.note ?? undefined}
    >
      {label || '·'}
      {mark?.approved && ' ✓'}
    </button>
  );
}

/** What can be done for one person on one day: attendance, or adding/removing the day. */
function CellDialog({
  jobId,
  today,
  row,
  shift,
  onClose,
}: {
  jobId: string;
  today: string;
  row: ScheduleRow;
  shift: ScheduleShift;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const on = row.shiftIds.includes(shift.id);
  const mark = row.attendance[shift.id];
  const working = !['STANDBY', 'DECLINED', 'CANCELLED'].includes(row.status);
  const canMarkHere =
    can('attendance.mark') &&
    on &&
    working &&
    shift.date <= today &&
    mark?.status !== 'REPLACED' &&
    (!mark?.approved || can('pay.approve'));
  const markIt = useAdminMutation(
    (status: string) =>
      send('/attendance', 'PUT', {
        assignmentId: row.assignmentId,
        shiftId: shift.id,
        status,
        checkIn: mark?.checkIn ?? null,
        checkOut: mark?.checkOut ?? null,
        note: mark?.note ?? null,
      }),
    'Attendance saved',
  );
  const days = useAdminMutation(
    (shiftIds: string[]) =>
      send(`/assignments/${row.assignmentId}`, 'PATCH', { allDays: false, shiftIds }),
    on ? 'Day removed' : 'Day added',
  );
  const remove = useAdminMutation(
    () => send(`/assignments/${row.assignmentId}`, 'DELETE'),
    'Taken off the job',
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={row.candidate.name}
      subtitle={`${shortDate(shift.date)} · ${timeRange(shift.start, shift.end)}`}
    >
      <div className={ui.form}>
        <p>
          {on
            ? mark
              ? `Marked ${ATTENDANCE_STATUSES[mark.status].toLowerCase()}${mark.approved ? ', approved' : ''}.`
              : `${ASSIGNMENT_STATUSES[row.status]}, not marked yet.`
            : 'Not working this day.'}
        </p>
        {canMarkHere && (
          <div className={styles.taps} role="group" aria-label="Attendance">
            {MARKABLE_ATTENDANCE.map((st) => (
              <button
                key={st}
                type="button"
                className={`${styles.tap} ${styles[`tap_${st}`]}`}
                aria-pressed={mark?.status === st}
                disabled={markIt.isPending}
                onClick={() => markIt.mutate(st, { onSuccess: onClose })}
              >
                {ATTENDANCE_STATUSES[st]}
              </button>
            ))}
          </div>
        )}
        <div className={ui.dialogActions} style={{ justifyContent: 'flex-start' }}>
          {can('assignments.manage') && !row.allDays && !mark && (
            <button
              className="btn"
              type="button"
              disabled={days.isPending || (on && row.shiftIds.length === 1)}
              onClick={() =>
                days.mutate(
                  on ? row.shiftIds.filter((x) => x !== shift.id) : [...row.shiftIds, shift.id],
                  { onSuccess: onClose },
                )
              }
            >
              {on ? 'Take off this day' : 'Add this day'}
            </button>
          )}
          <Link className="btn" to={`/admin/jobs/${jobId}?tab=attendance&date=${shift.date}`}>
            Open the day
          </Link>
          {can('assignments.manage') && Object.keys(row.attendance).length === 0 && (
            <button
              className="btn"
              type="button"
              disabled={remove.isPending}
              onClick={() => remove.mutate(undefined, { onSuccess: onClose })}
            >
              Take off the job
            </button>
          )}
        </div>
        {row.allDays && can('assignments.manage') && (
          <p className={ui.muted}>
            Works all days of this job. Change their status in the grid to stand them down.
          </p>
        )}
      </div>
    </Dialog>
  );
}
