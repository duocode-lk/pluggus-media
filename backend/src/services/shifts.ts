import type { JobType, WorkingDays } from '../generated/prisma/enums.js';
import { type DateKey, addDays, dayOfWeek, eachDate, isWeekend } from '../lib/dates.js';

/** Ongoing jobs (no end date) get shifts this many days past today; the window rolls forward on each sync. */
export const ONGOING_HORIZON_DAYS = 56;
export const DEFAULT_SHIFT = { start: '09:00', end: '17:00', peopleNeeded: 1 } as const;

export interface ShiftPlanJob {
  type: JobType;
  startDate: DateKey | null;
  endDate: DateKey | null;
  workingDays: WorkingDays;
  customDates: DateKey[];
  shiftStart: string | null;
  shiftEnd: string | null;
  peoplePerDay: number | null;
}

export interface ExistingShift {
  id: string;
  date: DateKey;
  start: string;
  end: string;
  peopleNeeded: number;
  hasAttendance: boolean;
}

export interface ShiftValues {
  start: string;
  end: string;
  peopleNeeded: number;
}

export interface ShiftSyncPlan {
  create: (ShiftValues & { date: DateKey })[];
  remove: string[];
  update: (ShiftValues & { id: string })[];
  /** Dates that would have to be removed but already have attendance. Non-empty → refuse (409). */
  locked: DateKey[];
}

export const shiftDefaults = (job: ShiftPlanJob): ShiftValues => ({
  start: job.shiftStart ?? DEFAULT_SHIFT.start,
  end: job.shiftEnd ?? DEFAULT_SHIFT.end,
  peopleNeeded: job.peoplePerDay ?? DEFAULT_SHIFT.peopleNeeded,
});

function matchesPattern(date: DateKey, pattern: WorkingDays): boolean {
  if (pattern === 'WEEKDAYS') return !isWeekend(date);
  if (pattern === 'WEEKENDS') return isWeekend(date);
  return true;
}

/**
 * The dates a job should have shifts on. Permanent jobs and jobs without a start date have none.
 * CUSTOM uses the chosen dates; other patterns walk from start to end (or a rolling horizon for
 * ongoing jobs, never shrinking below `keepUntil`, the last date that already has a shift).
 */
export function workingDates(job: ShiftPlanJob, today: DateKey, keepUntil?: DateKey): DateKey[] {
  if (job.type === 'PERMANENT') return [];
  if (job.workingDays === 'CUSTOM') return [...new Set(job.customDates)].sort();
  if (!job.startDate) return [];

  let end = job.endDate;
  if (!end) {
    const horizon = addDays(today > job.startDate ? today : job.startDate, ONGOING_HORIZON_DAYS);
    end = keepUntil && keepUntil > horizon ? keepUntil : horizon;
  }
  if (end < job.startDate) return [];
  return eachDate(job.startDate, end).filter((d) => matchesPattern(d, job.workingDays));
}

/**
 * Works out how to bring a job's shifts in line with its dates: one shift per working date.
 * Shifts with attendance are never removed. Future shifts without attendance follow changes to the
 * job's times and head count, unless someone changed that shift by hand (it no longer matches the
 * job's previous values).
 */
export function planShiftSync(
  previous: ShiftPlanJob | null,
  job: ShiftPlanJob,
  existing: ExistingShift[],
  today: DateKey,
): ShiftSyncPlan {
  const lastExisting = existing
    .map((s) => s.date)
    .sort()
    .at(-1);
  const wanted = new Set(workingDates(job, today, job.endDate ? undefined : lastExisting));
  const byDate = new Map(existing.map((s) => [s.date, s]));
  const values = shiftDefaults(job);
  const oldValues = previous ? shiftDefaults(previous) : null;

  const plan: ShiftSyncPlan = { create: [], remove: [], update: [], locked: [] };

  for (const date of wanted) {
    if (!byDate.has(date)) plan.create.push({ date, ...values });
  }

  for (const shift of existing) {
    if (!wanted.has(shift.date)) {
      if (shift.hasAttendance) plan.locked.push(shift.date);
      else plan.remove.push(shift.id);
      continue;
    }
    if (!oldValues || shift.hasAttendance || shift.date < today) continue;
    const untouched =
      shift.start === oldValues.start &&
      shift.end === oldValues.end &&
      shift.peopleNeeded === oldValues.peopleNeeded;
    const changed =
      shift.start !== values.start ||
      shift.end !== values.end ||
      shift.peopleNeeded !== values.peopleNeeded;
    if (untouched && changed) plan.update.push({ id: shift.id, ...values });
  }

  plan.create.sort((a, b) => a.date.localeCompare(b.date));
  plan.locked.sort();
  return plan;
}

/** "Sat 12 Dec" style label used in messages and errors. */
export function shortDate(date: DateKey): string {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const [, m, d] = date.split('-').map(Number) as [number, number, number];
  return `${names[dayOfWeek(date)]} ${d} ${months[m - 1]}`;
}
