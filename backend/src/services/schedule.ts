import type { AssignmentStatus, JobStatus } from '../generated/prisma/enums.js';
import { type DateKey, fromDateKey, toDateKey } from '../lib/dates.js';
import { type ClashWarning, type ShiftSlot, findClashes } from './clash.js';
import { countsTowardCoverage, coverage } from './coverage.js';
import type { Db } from './db-types.js';

/** People who are working, or have been asked to: they block the same hours elsewhere. */
export const BUSY: AssignmentStatus[] = ['OFFERED', 'CONFIRMED', 'COMPLETED'];
/** Someone with one of these is already on the job (adding them again is refused). */
export const ON_JOB: AssignmentStatus[] = ['OFFERED', 'CONFIRMED', 'COMPLETED', 'STANDBY'];
/** Jobs whose shifts appear on today's roster. */
export const ROSTER_JOBS: JobStatus[] = ['OPEN', 'CLOSED', 'FILLED'];

const covers = (a: { allDays: boolean; days: { shiftId: string }[] }, shiftId: string) =>
  a.allDays || a.days.some((d) => d.shiftId === shiftId);

/**
 * Everything the Schedule tab shows: the job's shifts with coverage, and one row per assignment
 * with the shifts it covers and the attendance marked on them.
 */
export async function jobSchedule(db: Db, jobId: string) {
  const [shifts, assignments] = await Promise.all([
    db.shift.findMany({ where: { jobId }, orderBy: [{ date: 'asc' }, { start: 'asc' }] }),
    db.assignment.findMany({
      where: { jobId },
      include: {
        candidate: { select: { id: true, name: true, phone: true, district: true } },
        days: { select: { shiftId: true } },
        attendance: {
          select: {
            shiftId: true,
            status: true,
            checkIn: true,
            checkOut: true,
            note: true,
            approvedAt: true,
            supervisorConfirmedAt: true,
          },
        },
      },
      orderBy: [{ offeredAt: 'asc' }],
    }),
  ]);
  const allIds = shifts.map((s) => s.id);
  return {
    shifts: shifts.map((s) => {
      const confirmed = assignments.filter(
        (a) =>
          covers(a, s.id) &&
          countsTowardCoverage(a.status, a.attendance.find((x) => x.shiftId === s.id)?.status),
      ).length;
      return {
        id: s.id,
        date: toDateKey(s.date),
        start: s.start,
        end: s.end,
        peopleNeeded: s.peopleNeeded,
        notes: s.notes,
        coverage: coverage(confirmed, s.peopleNeeded),
      };
    }),
    rows: assignments.map((a) => ({
      assignmentId: a.id,
      status: a.status,
      allDays: a.allDays,
      rate: Number(a.rate),
      role: a.role,
      candidate: a.candidate,
      shiftIds: a.allDays ? allIds : a.days.map((d) => d.shiftId),
      attendance: Object.fromEntries(
        a.attendance.map((x) => [
          x.shiftId,
          {
            status: x.status,
            checkIn: x.checkIn,
            checkOut: x.checkOut,
            note: x.note,
            approved: x.approvedAt !== null,
            supervisorConfirmed: x.supervisorConfirmedAt !== null,
          },
        ]),
      ),
    })),
  };
}

/**
 * One day's shifts with the people on each: today's roster across jobs, the Attendance tab for one
 * job, and the supervisor page. Standby people are listed apart, ready to step in.
 */
export async function dayRoster(db: Db, date: DateKey, jobId?: string) {
  const shifts = await db.shift.findMany({
    where: {
      date: fromDateKey(date),
      job: jobId ? { id: jobId } : { deletedAt: null, status: { in: ROSTER_JOBS } },
    },
    include: {
      job: {
        select: {
          id: true,
          title: true,
          district: true,
          siteAddress: true,
          status: true,
          company: { select: { name: true } },
        },
      },
    },
    orderBy: [{ start: 'asc' }],
  });
  if (shifts.length === 0) return [];
  const shiftIds = shifts.map((s) => s.id);
  const assignments = await db.assignment.findMany({
    where: {
      jobId: { in: [...new Set(shifts.map((s) => s.jobId))] },
      status: { notIn: ['DECLINED', 'CANCELLED'] },
      OR: [{ allDays: true }, { days: { some: { shiftId: { in: shiftIds } } } }],
    },
    include: {
      candidate: { select: { id: true, name: true, phone: true } },
      days: { where: { shiftId: { in: shiftIds } }, select: { shiftId: true } },
      attendance: { where: { shiftId: { in: shiftIds } } },
    },
    orderBy: [{ offeredAt: 'asc' }],
  });

  return shifts
    .map((s) => {
      const mine = assignments.filter((a) => a.jobId === s.jobId && covers(a, s.id));
      const marked = (a: (typeof mine)[number]) => a.attendance.find((x) => x.shiftId === s.id);
      // A person replaced for the whole job still shows on days they have attendance for.
      const people = mine.filter(
        (a) => a.status !== 'STANDBY' && (a.status !== 'REPLACED' || marked(a)),
      );
      const confirmed = people.filter((a) => countsTowardCoverage(a.status, marked(a)?.status));
      return {
        job: {
          id: s.job.id,
          title: s.job.title,
          client: s.job.company?.name ?? null,
          district: s.job.district,
          siteAddress: s.job.siteAddress,
          status: s.job.status,
        },
        shift: {
          id: s.id,
          date,
          start: s.start,
          end: s.end,
          peopleNeeded: s.peopleNeeded,
          notes: s.notes,
        },
        coverage: coverage(confirmed.length, s.peopleNeeded),
        people: people.map((a) => {
          const x = marked(a);
          return {
            assignmentId: a.id,
            status: a.status,
            role: a.role,
            candidate: a.candidate,
            attendance: x
              ? {
                  status: x.status,
                  checkIn: x.checkIn,
                  checkOut: x.checkOut,
                  note: x.note,
                  approved: x.approvedAt !== null,
                  supervisorConfirmed: x.supervisorConfirmedAt !== null,
                }
              : null,
          };
        }),
        standby: mine
          .filter((a) => a.status === 'STANDBY')
          .map((a) => ({ assignmentId: a.id, candidate: a.candidate })),
      };
    })
    .sort(
      (a, b) =>
        a.job.district.localeCompare(b.job.district) ||
        (a.job.siteAddress ?? '').localeCompare(b.job.siteAddress ?? '') ||
        a.shift.start.localeCompare(b.shift.start),
    );
}
export type DayShift = Awaited<ReturnType<typeof dayRoster>>[number];

/**
 * Clash warnings for giving each candidate the `proposed` shifts: overlapping hours on another
 * job they are working or have been offered, and days outside their stated availability.
 */
export async function clashesFor(
  db: Db,
  candidateIds: string[],
  proposed: ShiftSlot[],
  jobId: string,
): Promise<Map<string, ClashWarning[]>> {
  const out = new Map<string, ClashWarning[]>();
  if (candidateIds.length === 0 || proposed.length === 0) return out;
  const dates = [...new Set(proposed.map((p) => fromDateKey(p.date)))];
  const [people, assignments] = await Promise.all([
    db.candidate.findMany({
      where: { id: { in: candidateIds } },
      select: { id: true, availability: true },
    }),
    db.assignment.findMany({
      where: { candidateId: { in: candidateIds }, status: { in: BUSY }, jobId: { not: jobId } },
      select: {
        candidateId: true,
        allDays: true,
        job: {
          select: {
            id: true,
            title: true,
            shifts: {
              where: { date: { in: dates } },
              select: { id: true, date: true, start: true, end: true },
            },
          },
        },
        days: {
          where: { shift: { date: { in: dates } } },
          select: { shift: { select: { id: true, date: true, start: true, end: true } } },
        },
      },
    }),
  ]);
  for (const p of people) {
    const existing: ShiftSlot[] = assignments
      .filter((a) => a.candidateId === p.id)
      .flatMap((a) =>
        (a.allDays ? a.job.shifts : a.days.map((d) => d.shift)).map((s) => ({
          shiftId: s.id,
          jobId: a.job.id,
          jobTitle: a.job.title,
          date: toDateKey(s.date),
          start: s.start,
          end: s.end,
        })),
      );
    const warnings = findClashes(proposed, existing, p.availability);
    if (warnings.length > 0) out.set(p.id, warnings);
  }
  return out;
}

/** A job's shifts as clash slots. */
export const slotsOf = (
  job: { id: string; title: string },
  shifts: { id: string; date: Date; start: string; end: string }[],
): ShiftSlot[] =>
  shifts.map((s) => ({
    shiftId: s.id,
    jobId: job.id,
    jobTitle: job.title,
    date: toDateKey(s.date),
    start: s.start,
    end: s.end,
  }));
