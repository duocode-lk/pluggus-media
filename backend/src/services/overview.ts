import type { AssignmentStatus, JobStatus } from '../generated/prisma/enums.js';
import { addDays, fromDateKey, toDateKey, todayKey, type DateKey } from '../lib/dates.js';
import { colomboToday } from '../shared/age.js';
import { countsTowardCoverage, coverage, type Coverage } from './coverage.js';
import type { Db } from './db-types.js';

/** Jobs whose shifts are being worked: published, closed to applications or filled. */
const RUNNING: JobStatus[] = ['OPEN', 'CLOSED', 'FILLED'];
const PLACED: AssignmentStatus[] = ['CONFIRMED', 'COMPLETED'];
export const CHART_DAYS = 30;
export const NEW_REGISTRATION_DAYS = 7;

export interface ShiftCoverage {
  shiftId: string;
  jobId: string;
  date: DateKey;
  start: string;
  end: string;
  coverage: Coverage;
}

/** Confirmed people against people needed, for every running shift between two dates. */
export async function shiftCoverage(
  db: Db,
  from: DateKey,
  to: DateKey,
  jobId?: string,
): Promise<ShiftCoverage[]> {
  const shifts = await db.shift.findMany({
    where: {
      date: { gte: fromDateKey(from), lte: fromDateKey(to) },
      ...(jobId ? { jobId } : { job: { deletedAt: null, status: { in: RUNNING } } }),
    },
    select: { id: true, jobId: true, date: true, start: true, end: true, peopleNeeded: true },
    orderBy: [{ date: 'asc' }, { start: 'asc' }],
  });
  if (shifts.length === 0) return [];
  const shiftIds = shifts.map((s) => s.id);
  const assignments = await db.assignment.findMany({
    where: { jobId: { in: [...new Set(shifts.map((s) => s.jobId))] }, status: { in: PLACED } },
    select: {
      jobId: true,
      status: true,
      allDays: true,
      days: { where: { shiftId: { in: shiftIds } }, select: { shiftId: true } },
      attendance: { where: { shiftId: { in: shiftIds } }, select: { shiftId: true, status: true } },
    },
  });
  return shifts.map((s) => {
    const confirmed = assignments.filter(
      (a) =>
        a.jobId === s.jobId &&
        (a.allDays || a.days.some((d) => d.shiftId === s.id)) &&
        countsTowardCoverage(a.status, a.attendance.find((x) => x.shiftId === s.id)?.status),
    ).length;
    return {
      shiftId: s.id,
      jobId: s.jobId,
      date: toDateKey(s.date),
      start: s.start,
      end: s.end,
      coverage: coverage(confirmed, s.peopleNeeded),
    };
  });
}

/** Counts per Colombo day for the last `days` days, oldest first, zero-filled. */
function perDay(dates: Date[], today: DateKey, days: number) {
  const counts = new Map<DateKey, number>();
  for (const d of dates) {
    const key = colomboToday(d);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: days }, (_, i) => addDays(today, i - days + 1)).map((date) => ({
    date,
    count: counts.get(date) ?? 0,
  }));
}

/** Start of a Colombo day as a timestamp (Colombo is UTC+5:30 all year). */
const colomboMidnight = (key: DateKey) => new Date(`${key}T00:00:00+05:30`);

export async function getOverview(db: Db, now = new Date()) {
  const today = todayKey(now);
  const weekEnd = addDays(today, 6);
  const chartFrom = colomboMidnight(addDays(today, 1 - CHART_DAYS));

  const [newApplications, newRegistrations, newRequests, newMessages, openJobs, awaitingApproval] =
    await Promise.all([
      db.application.count({ where: { status: 'NEW' } }),
      db.candidate.count({
        where: {
          isPromoter: true,
          deletedAt: null,
          createdAt: { gte: colomboMidnight(addDays(today, 1 - NEW_REGISTRATION_DAYS)) },
        },
      }),
      db.serviceRequest.count({ where: { status: 'NEW' } }),
      db.message.count({ where: { status: 'NEW' } }),
      db.job.count({ where: { status: 'OPEN', deletedAt: null } }),
      db.attendance.count({
        where: { approvedAt: null, shift: { date: { lte: fromDateKey(today) } } },
      }),
    ]);

  const week = await shiftCoverage(db, today, weekEnd);
  const todays = week.filter((s) => s.date === today);
  const jobs = await db.job.findMany({
    where: { id: { in: [...new Set(todays.map((s) => s.jobId))] } },
    select: {
      id: true,
      title: true,
      slug: true,
      district: true,
      siteAddress: true,
      company: { select: { name: true } },
    },
  });

  const [applications, placements] = await Promise.all([
    db.application.findMany({
      where: { createdAt: { gte: chartFrom } },
      select: { createdAt: true },
    }),
    db.assignment.findMany({
      where: {
        status: { in: PLACED },
        OR: [
          { respondedAt: { gte: chartFrom } },
          { respondedAt: null, offeredAt: { gte: chartFrom } },
        ],
      },
      select: { respondedAt: true, offeredAt: true },
    }),
  ]);
  const appsPerDay = perDay(
    applications.map((a) => a.createdAt),
    today,
    CHART_DAYS,
  );
  const placedPerDay = perDay(
    placements.map((p) => p.respondedAt ?? p.offeredAt),
    today,
    CHART_DAYS,
  );

  return {
    today,
    counts: {
      newApplications,
      newRegistrations,
      newRequests,
      newMessages,
      openJobs,
      todayConfirmed: todays.reduce(
        (n, s) => n + Math.min(s.coverage.confirmed, s.coverage.needed),
        0,
      ),
      todayNeeded: todays.reduce((n, s) => n + s.coverage.needed, 0),
      shortShiftsNext7Days: week.filter((s) => s.coverage.shortBy > 0).length,
      awaitingApproval,
    },
    todayJobs: todays
      .map((s) => {
        const job = jobs.find((j) => j.id === s.jobId);
        return {
          jobId: s.jobId,
          title: job?.title ?? '',
          slug: job?.slug ?? '',
          client: job?.company?.name ?? null,
          district: job?.district ?? '',
          site: job?.siteAddress ?? null,
          start: s.start,
          end: s.end,
          ...s.coverage,
        };
      })
      .sort((a, b) => b.shortBy - a.shortBy || a.start.localeCompare(b.start)),
    chart: appsPerDay.map((d, i) => ({
      date: d.date,
      applications: d.count,
      placements: placedPerDay[i]?.count ?? 0,
    })),
  };
}
