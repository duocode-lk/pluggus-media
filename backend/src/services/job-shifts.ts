import type { Job } from '../generated/prisma/client.js';
import { HttpError } from '../lib/errors.js';
import { type DateKey, fromDateKey, toDateKey, todayKey } from '../lib/dates.js';
import type { Db } from './db-types.js';
import { type DurationInput, jobDuration } from '../shared/duration.js';
import { type ShiftPlanJob, type ShiftSyncPlan, planShiftSync, shortDate } from './shifts.js';

type JobDates = Pick<
  Job,
  | 'type'
  | 'startDate'
  | 'endDate'
  | 'workingDays'
  | 'customDates'
  | 'shiftStart'
  | 'shiftEnd'
  | 'peoplePerDay'
>;

const key = (d: Date | null): DateKey | null => (d ? toDateKey(d) : null);

export function toPlanJob(job: JobDates): ShiftPlanJob {
  return {
    type: job.type,
    startDate: key(job.startDate),
    endDate: key(job.endDate),
    workingDays: job.workingDays,
    customDates: job.customDates.map(toDateKey),
    shiftStart: job.shiftStart,
    shiftEnd: job.shiftEnd,
    peoplePerDay: job.peoplePerDay,
  };
}

export const toDurationInput = (job: JobDates): DurationInput => toPlanJob(job);
export const durationOf = (job: JobDates) => jobDuration(toDurationInput(job));

/**
 * Brings a job's shifts in line with its dates (see planShiftSync). `previous` is the job before the
 * edit, so hand-edited shifts keep their values. Throws 409 SHIFTS_LOCKED, listing the dates, if a
 * shift with attendance would have to go; nothing is changed in that case.
 */
export async function syncJobShifts(
  db: Db,
  jobId: string,
  previous: ShiftPlanJob | null,
  today: DateKey = todayKey(),
): Promise<ShiftSyncPlan> {
  const job = await db.job.findUniqueOrThrow({ where: { id: jobId } });
  const existing = await db.shift.findMany({
    where: { jobId },
    select: {
      id: true,
      date: true,
      start: true,
      end: true,
      peopleNeeded: true,
      _count: { select: { attendance: true } },
    },
  });
  const plan = planShiftSync(
    previous,
    toPlanJob(job),
    existing.map((s) => ({
      ...s,
      date: toDateKey(s.date),
      hasAttendance: s._count.attendance > 0,
    })),
    today,
  );
  if (plan.locked.length > 0) {
    throw new HttpError(
      409,
      'SHIFTS_LOCKED',
      `These dates already have attendance and can't be removed: ${plan.locked.map(shortDate).join(', ')}`,
      undefined,
      { lockedDates: plan.locked },
    );
  }
  if (plan.remove.length > 0) await db.shift.deleteMany({ where: { id: { in: plan.remove } } });
  for (const { id, ...values } of plan.update)
    await db.shift.update({ where: { id }, data: values });
  if (plan.create.length > 0) {
    await db.shift.createMany({
      data: plan.create.map(({ date, ...values }) => ({
        jobId,
        date: fromDateKey(date),
        ...values,
      })),
    });
  }
  return plan;
}
