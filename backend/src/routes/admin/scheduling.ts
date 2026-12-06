import { Router } from 'express';
import { z } from 'zod';
import { requirePermission, staffOf } from '../../auth/middleware.js';
import { env } from '../../config/env.js';
import { prisma } from '../../db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { fromDateKey, toDateKey, todayKey } from '../../lib/dates.js';
import { HttpError } from '../../lib/errors.js';
import { optionalEnum, parseQuery } from '../../lib/http.js';
import { approveDay, markAttendance, replaceForDay } from '../../services/attendance.js';
import { reliabilityFor } from '../../services/candidates.js';
import { recalculatePayLine } from '../../services/payroll.js';
import { hashToken, linkExpiry, newToken } from '../../services/supervisor-links.js';
import { ON_JOB, clashesFor, dayRoster, jobSchedule, slotsOf } from '../../services/schedule.js';
import {
  approveDayInput,
  assignInput,
  assignmentUpdate,
  attendanceInput,
  replaceInput,
  shiftUpdate,
  supervisorLinkInput,
} from '../../shared/admin.js';
import { AVAILABILITY, DISTRICTS, INTERESTS, LANGUAGES } from '../../shared/constants.js';
import { can } from '../../shared/permissions.js';
import { audit, found, idOf, searchText } from './util.js';

/** Schedule grid, assigning people, attendance, today's roster and supervisor links. */
export const schedulingRouter = Router();
const canView = requirePermission('jobs.manage');
const canAssign = requirePermission('assignments.manage');
const canMark = requirePermission('attendance.mark');

const enumKeys = <T extends object>(o: T) =>
  Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];
const dateQuery = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
});
const liveJob = async (id: string) =>
  found(await prisma.job.findFirst({ where: { id, deletedAt: null } }), 'Job');

// ── Schedule ─────────────────────────────────────────────────────────────────────────────────
schedulingRouter.get('/jobs/:id/schedule', canView, async (req, res) => {
  const job = await liveJob(idOf(req));
  res.json({ today: todayKey(), ...(await jobSchedule(prisma, job.id)) });
});

/** One shift's times, head count or notes, changed by hand (later date changes leave it alone). */
schedulingRouter.patch('/shifts/:id', canView, async (req, res) => {
  const id = idOf(req);
  const data = shiftUpdate.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const before = found(await tx.shift.findUnique({ where: { id } }), 'Shift');
    const after = await tx.shift.update({ where: { id }, data });
    await audit(tx, req, 'Shift', id, 'UPDATE', before, after);
  });
  res.json({ id });
});

// ── Assign ───────────────────────────────────────────────────────────────────────────────────
const searchQuery = z.object({
  q: searchText,
  district: optionalEnum(DISTRICTS),
  availability: optionalEnum(enumKeys(AVAILABILITY)),
  interest: optionalEnum(enumKeys(INTERESTS)),
  language: optionalEnum(enumKeys(LANGUAGES)),
  minAge: z.coerce.number().int().min(16).max(80).optional().catch(undefined),
  maxAge: z.coerce.number().int().min(16).max(80).optional().catch(undefined),
  minRating: z.coerce.number().int().min(1).max(5).optional().catch(undefined),
  minReliability: z.coerce.number().int().min(0).max(100).optional().catch(undefined),
  workedForClient: z.enum(['1']).optional().catch(undefined),
  shiftIds: z
    .string()
    .max(10_000)
    .optional()
    .transform((s) => (s ? s.split(',').filter(Boolean) : [])),
});

/** Born on or before this date → at least `years` old today. */
const bornBy = (today: string, years: number) =>
  fromDateKey(`${Number(today.slice(0, 4)) - years}${today.slice(4)}`);

/**
 * People to add to a job, best first (reliability, then rating), with what they'd clash with on
 * the chosen days (all of the job's days from today when none are chosen).
 */
schedulingRouter.get('/jobs/:id/assign/candidates', canAssign, async (req, res) => {
  const job = await liveJob(idOf(req));
  const q = parseQuery(searchQuery, req);
  const today = todayKey();
  const digits = q.q?.replace(/\D/g, '').replace(/^(94|0)/, '') ?? '';
  const where: Prisma.CandidateWhereInput = {
    deletedAt: null,
    status: 'ACTIVE',
    district: q.district,
    ...(q.availability && { availability: { has: q.availability } }),
    ...(q.interest && { interests: { has: q.interest } }),
    ...(q.language && { languages: { has: q.language } }),
    ...(q.minRating && { rating: { gte: q.minRating } }),
    ...((q.minAge || q.maxAge) && {
      dateOfBirth: {
        ...(q.minAge && { lte: bornBy(today, q.minAge) }),
        ...(q.maxAge && { gt: bornBy(today, q.maxAge + 1) }),
      },
    }),
    ...(q.workedForClient &&
      job.companyId && {
        assignments: {
          some: { status: { in: ['CONFIRMED', 'COMPLETED'] }, job: { companyId: job.companyId } },
        },
      }),
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: 'insensitive' } },
        ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
      ],
    }),
  };
  const people = await prisma.candidate.findMany({
    where,
    select: {
      id: true,
      name: true,
      phone: true,
      district: true,
      dateOfBirth: true,
      rating: true,
      availability: true,
      languages: true,
      isPromoter: true,
      assignments: {
        where: {
          OR: [
            { jobId: job.id },
            ...(job.companyId ? [{ job: { companyId: job.companyId } }] : []),
          ],
        },
        select: { jobId: true, status: true },
      },
    },
    take: 300,
  });
  const scores = await reliabilityFor(
    prisma,
    people.map((p) => p.id),
  );
  const ranked = people
    .map((p) => ({ ...p, reliability: scores.get(p.id)?.percent ?? null }))
    .filter((p) => q.minReliability === undefined || (p.reliability ?? -1) >= q.minReliability)
    .sort(
      (a, b) =>
        (b.reliability ?? -1) - (a.reliability ?? -1) ||
        (b.rating ?? 0) - (a.rating ?? 0) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 40);

  const shifts = await prisma.shift.findMany({
    where: q.shiftIds.length
      ? { jobId: job.id, id: { in: q.shiftIds } }
      : { jobId: job.id, date: { gte: fromDateKey(today) } },
    select: { id: true, date: true, start: true, end: true },
  });
  const warnings = await clashesFor(
    prisma,
    ranked.map((p) => p.id),
    slotsOf(job, shifts),
    job.id,
  );
  res.json(
    ranked.map(({ assignments, dateOfBirth, ...p }) => {
      const onJob = assignments.find((a) => a.jobId === job.id && ON_JOB.includes(a.status));
      return {
        ...p,
        age: dateOfBirth ? ageYears(toDateKey(dateOfBirth), today) : null,
        workedForClient: assignments.some(
          (a) => a.jobId !== job.id && ['CONFIRMED', 'COMPLETED'].includes(a.status),
        ),
        onJob: onJob?.status ?? null,
        warnings: (warnings.get(p.id) ?? []).map((w) => w.message),
      };
    }),
  );
});

const ageYears = (dob: string, today: string) =>
  Number(today.slice(0, 4)) - Number(dob.slice(0, 4)) - (today.slice(5) < dob.slice(5) ? 1 : 0);

/** Adds people to the job (whole job or chosen days). Warnings are returned, never blocking. */
schedulingRouter.post('/jobs/:id/assignments', canAssign, async (req, res) => {
  const job = await liveJob(idOf(req));
  if (job.status === 'COMPLETED') {
    throw new HttpError(409, 'JOB_COMPLETED', 'This job is completed. Reopen it to add people.');
  }
  const v = assignInput.parse(req.body);
  const shifts = v.allDays
    ? []
    : await prisma.shift.findMany({ where: { jobId: job.id, id: { in: v.shiftIds } } });
  if (!v.allDays && shifts.length !== new Set(v.shiftIds).size) {
    throw new HttpError(400, 'VALIDATION', 'Some of those days are not part of this job.', {
      shiftIds: 'Pick days from this job',
    });
  }
  const people = await prisma.candidate.findMany({
    where: { id: { in: v.candidateIds }, deletedAt: null },
    select: {
      id: true,
      name: true,
      status: true,
      assignments: { where: { jobId: job.id, status: { in: ON_JOB } }, select: { id: true } },
    },
  });
  const skipped: { candidateId: string; name: string; reason: string }[] = [];
  const ok = people.filter((p) => {
    const reason =
      p.status !== 'ACTIVE'
        ? `Marked ${p.status.toLowerCase()}`
        : p.assignments.length > 0
          ? 'Already on this job'
          : null;
    if (reason) skipped.push({ candidateId: p.id, name: p.name, reason });
    return !reason;
  });
  const created = await prisma.$transaction(async (tx) => {
    const out: { assignmentId: string; candidateId: string; name: string }[] = [];
    for (const p of ok) {
      const a = await tx.assignment.create({
        data: {
          candidateId: p.id,
          jobId: job.id,
          allDays: v.allDays,
          status: v.status,
          rate: v.rate ?? job.payRate,
          role: v.role,
          ...(v.status === 'CONFIRMED' && { respondedAt: new Date() }),
          ...(!v.allDays && { days: { create: shifts.map((s) => ({ shiftId: s.id })) } }),
        },
      });
      await audit(tx, req, 'Assignment', a.id, 'CREATE', null, a);
      out.push({ assignmentId: a.id, candidateId: p.id, name: p.name });
    }
    return out;
  });
  const proposed = v.allDays
    ? await prisma.shift.findMany({
        where: { jobId: job.id, date: { gte: fromDateKey(todayKey()) } },
      })
    : shifts;
  const warnings = await clashesFor(
    prisma,
    ok.map((p) => p.id),
    slotsOf(job, proposed),
    job.id,
  );
  res.status(201).json({
    created,
    skipped,
    warnings: Object.fromEntries([...warnings].map(([id, w]) => [id, w.map((x) => x.message)])),
  });
});

/** Status, days, rate or role of one assignment. Days with attendance can't be taken away. */
schedulingRouter.patch('/assignments/:id', canAssign, async (req, res) => {
  const id = idOf(req);
  const v = assignmentUpdate.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const before = found(
      await tx.assignment.findUnique({
        where: { id },
        include: { days: { select: { shiftId: true } }, attendance: { select: { shiftId: true } } },
      }),
      'Assignment',
    );
    const allDays = v.allDays ?? before.allDays;
    if (!allDays && (v.shiftIds || v.allDays === false)) {
      const keep = new Set(v.shiftIds ?? before.days.map((d) => d.shiftId));
      const valid = await tx.shift.count({ where: { jobId: before.jobId, id: { in: [...keep] } } });
      if (valid !== keep.size) {
        throw new HttpError(400, 'VALIDATION', 'Some of those days are not part of this job.');
      }
      const locked = before.attendance.filter((x) => !keep.has(x.shiftId));
      if (locked.length > 0) {
        throw new HttpError(
          409,
          'DAYS_LOCKED',
          'Days with attendance can’t be taken away from this person.',
          undefined,
          { shiftIds: locked.map((x) => x.shiftId) },
        );
      }
      await tx.assignmentDay.deleteMany({
        where: { assignmentId: id, shiftId: { notIn: [...keep] } },
      });
      const have = new Set(before.days.map((d) => d.shiftId));
      await tx.assignmentDay.createMany({
        data: [...keep]
          .filter((s) => !have.has(s))
          .map((shiftId) => ({ assignmentId: id, shiftId })),
      });
    }
    if (v.allDays === true) await tx.assignmentDay.deleteMany({ where: { assignmentId: id } });
    const after = await tx.assignment.update({
      where: { id },
      data: {
        allDays,
        status: v.status,
        rate: v.rate,
        role: v.role,
        ...(v.status &&
          v.status !== before.status &&
          ['CONFIRMED', 'DECLINED'].includes(v.status) && { respondedAt: new Date() }),
      },
    });
    if (v.rate !== undefined && v.rate !== Number(before.rate)) await recalculatePayLine(tx, id);
    const { attendance: _a, ...plain } = before;
    await audit(tx, req, 'Assignment', id, 'UPDATE', plain, after);
  });
  res.json({ id });
});

/** Taking someone off a job they never worked. With attendance, cancel instead. */
schedulingRouter.delete('/assignments/:id', canAssign, async (req, res) => {
  const id = idOf(req);
  await prisma.$transaction(async (tx) => {
    const before = found(
      await tx.assignment.findUnique({
        where: { id },
        include: { _count: { select: { attendance: true } } },
      }),
      'Assignment',
    );
    if (before._count.attendance > 0) {
      throw new HttpError(
        409,
        'HAS_ATTENDANCE',
        'This person has attendance on this job. Cancel the assignment instead.',
      );
    }
    await tx.assignment.delete({ where: { id } });
    await audit(tx, req, 'Assignment', id, 'DELETE', before, null);
  });
  res.status(204).end();
});

// ── Attendance and roster ────────────────────────────────────────────────────────────────────
/** One day of one job, plus the job's shift dates for the date picker. */
schedulingRouter.get('/jobs/:id/attendance', canMark, async (req, res) => {
  const job = await liveJob(idOf(req));
  const shifts = await prisma.shift.findMany({
    where: { jobId: job.id },
    select: { date: true },
    orderBy: { date: 'asc' },
  });
  const dates = shifts.map((s) => toDateKey(s.date));
  const today = todayKey();
  const asked = parseQuery(dateQuery, req).date;
  // Default: today, else the last day already worked, else the first day.
  const date =
    asked ??
    (dates.includes(today) ? today : ([...dates].reverse().find((d) => d < today) ?? dates[0]));
  const [shift] = date ? await dayRoster(prisma, date, job.id) : [];
  res.json({ today, date: date ?? null, dates, shift: shift ?? null });
});

schedulingRouter.get('/roster', canMark, async (req, res) => {
  const date = parseQuery(dateQuery, req).date ?? todayKey();
  res.json({ today: todayKey(), date, shifts: await dayRoster(prisma, date) });
});

schedulingRouter.put('/attendance', canMark, async (req, res) => {
  const v = attendanceInput.parse(req.body);
  const staff = staffOf(req);
  const row = await prisma.$transaction(async (tx) => {
    const { before, after } = await markAttendance(tx, v, staff.id, can(staff.role, 'pay.approve'));
    await audit(tx, req, 'Attendance', after.id, before ? 'UPDATE' : 'CREATE', before, after);
    return after;
  });
  res.json({
    id: row.id,
    status: row.status,
    hoursWorked: row.hoursWorked === null ? null : Number(row.hoursWorked),
  });
});

schedulingRouter.post(
  '/jobs/:id/attendance/approve',
  requirePermission('pay.approve'),
  async (req, res) => {
    const job = await liveJob(idOf(req));
    const { date } = approveDayInput.parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const r = await approveDay(tx, job.id, date, staffOf(req).id);
      await audit(tx, req, 'Shift', r.shiftId, 'APPROVE_ATTENDANCE', null, {
        date,
        approved: r.approved,
      });
      return r;
    });
    res.json({ approved: result.approved });
  },
);

schedulingRouter.post('/attendance/replace', canMark, async (req, res) => {
  const v = replaceInput.parse(req.body);
  const { replacement } = await prisma.$transaction(async (tx) => {
    const r = await replaceForDay(tx, v, staffOf(req).id);
    await audit(tx, req, 'Assignment', v.assignmentId, 'REPLACE_DAY', null, {
      shiftId: v.shiftId,
      replacementId: r.replacement.id,
    });
    return r;
  });
  res.status(201).json({ assignmentId: replacement.id });
});

// ── Supervisor links ─────────────────────────────────────────────────────────────────────────
/**
 * A link for the client's site supervisor to see and confirm one day's attendance for this job.
 * The token is shown once; only its hash is kept.
 */
schedulingRouter.post('/jobs/:id/supervisor-links', canMark, async (req, res) => {
  const job = await liveJob(idOf(req));
  const { date } = supervisorLinkInput.parse(req.body);
  found(
    await prisma.shift.findUnique({
      where: { jobId_date: { jobId: job.id, date: fromDateKey(date) } },
    }),
    'Shift',
  );
  const expiresAt = linkExpiry(date);
  if (expiresAt <= new Date())
    throw new HttpError(400, 'DAY_OVER', 'That day is over; links are for today or later.');
  const token = newToken();
  const link = await prisma.$transaction(async (tx) => {
    const l = await tx.supervisorLink.create({
      data: {
        jobId: job.id,
        date: fromDateKey(date),
        tokenHash: hashToken(token),
        expiresAt,
        createdById: staffOf(req).id,
      },
    });
    await audit(tx, req, 'SupervisorLink', l.id, 'CREATE', null, {
      jobId: job.id,
      date,
      expiresAt,
    });
    return l;
  });
  res
    .status(201)
    .set('Cache-Control', 'no-store')
    .json({
      url: `${env.PUBLIC_SITE_URL}/supervisor/${token}`,
      expiresAt: link.expiresAt.toISOString(),
    });
});
