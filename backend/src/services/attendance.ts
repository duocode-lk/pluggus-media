import type { z } from 'zod';
import { type DateKey, fromDateKey, shiftHours, toDateKey, todayKey } from '../lib/dates.js';
import { HttpError } from '../lib/errors.js';
import type { attendanceInput } from '../shared/admin.js';
import type { Db } from './db-types.js';
import { recalculatePayLine } from './payroll.js';
import { shortDate } from './shifts.js';

type AttendanceValues = z.output<typeof attendanceInput>;

/** An assignment and one of its shifts, checked to belong together. */
async function assignmentShift(db: Db, assignmentId: string, shiftId: string) {
  const a = await db.assignment.findUnique({
    where: { id: assignmentId },
    include: { days: { where: { shiftId }, select: { id: true } } },
  });
  const shift = await db.shift.findUnique({ where: { id: shiftId } });
  if (!a || !shift || shift.jobId !== a.jobId) {
    throw new HttpError(404, 'NOT_FOUND', 'That person is not on this shift');
  }
  if (!a.allDays && a.days.length === 0) {
    throw new HttpError(409, 'NOT_ON_SHIFT', 'That person is not working this day');
  }
  return { a, shift, date: toDateKey(shift.date) };
}

/**
 * Marks (or changes) one person's attendance for one shift. Hours come from the check-in and
 * check-out times. Changing an approved mark needs `canApprove` and sends it back for approval;
 * the pay line follows.
 */
export async function markAttendance(
  db: Db,
  v: AttendanceValues,
  staffId: string,
  canApprove: boolean,
  today: DateKey = todayKey(),
) {
  const { a, date } = await assignmentShift(db, v.assignmentId, v.shiftId);
  if (date > today) {
    throw new HttpError(400, 'FUTURE_SHIFT', `${shortDate(date)} hasn't happened yet.`);
  }
  if (['STANDBY', 'DECLINED', 'CANCELLED'].includes(a.status)) {
    throw new HttpError(
      409,
      'NOT_WORKING',
      'Only people working this job can be marked. Use Replace for standby.',
    );
  }
  const before = await db.attendance.findUnique({
    where: { assignmentId_shiftId: { assignmentId: v.assignmentId, shiftId: v.shiftId } },
  });
  if (before?.approvedAt && !canApprove) {
    throw new HttpError(
      403,
      'ALREADY_APPROVED',
      'This day is already approved. Ask a manager to change it.',
    );
  }
  const values = {
    status: v.status,
    checkIn: v.checkIn,
    checkOut: v.checkOut,
    hoursWorked: v.checkIn && v.checkOut ? round2(shiftHours(v.checkIn, v.checkOut)) : null,
    note: v.note,
    markedById: staffId,
    approvedById: null,
    approvedAt: null,
  };
  const after = await db.attendance.upsert({
    where: { assignmentId_shiftId: { assignmentId: v.assignmentId, shiftId: v.shiftId } },
    create: { assignmentId: v.assignmentId, shiftId: v.shiftId, ...values },
    update: values,
  });
  if (before?.approvedAt) await recalculatePayLine(db, v.assignmentId);
  return { before, after };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Approves every unapproved mark on a job's shift for that date and updates the pay lines. */
export async function approveDay(
  db: Db,
  jobId: string,
  date: DateKey,
  staffId: string,
  today = todayKey(),
) {
  if (date > today)
    throw new HttpError(400, 'FUTURE_SHIFT', `${shortDate(date)} hasn't happened yet.`);
  const shift = await db.shift.findUnique({
    where: { jobId_date: { jobId, date: fromDateKey(date) } },
  });
  if (!shift) throw new HttpError(404, 'NOT_FOUND', `No shift on ${shortDate(date)}`);
  const rows = await db.attendance.findMany({
    where: { shiftId: shift.id, approvedAt: null },
    select: { id: true, assignmentId: true },
  });
  if (rows.length === 0) {
    throw new HttpError(409, 'NOTHING_TO_APPROVE', 'Nothing waiting for approval on this day.');
  }
  await db.attendance.updateMany({
    where: { id: { in: rows.map((r) => r.id) } },
    data: { approvedAt: new Date(), approvedById: staffId },
  });
  for (const assignmentId of new Set(rows.map((r) => r.assignmentId))) {
    await recalculatePayLine(db, assignmentId);
  }
  return { shiftId: shift.id, approved: rows.length };
}

/**
 * "Replace for this day": the original person is marked REPLACED on that shift, and the standby
 * person gets their own one-day assignment, so pay and billing follow whoever worked.
 */
export async function replaceForDay(
  db: Db,
  v: { assignmentId: string; shiftId: string; standbyAssignmentId: string },
  staffId: string,
) {
  const { a, shift } = await assignmentShift(db, v.assignmentId, v.shiftId);
  const standby = await db.assignment.findUnique({ where: { id: v.standbyAssignmentId } });
  if (!standby || standby.jobId !== a.jobId || standby.status !== 'STANDBY') {
    throw new HttpError(409, 'NOT_STANDBY', 'Choose someone from this job’s standby list.');
  }
  const existing = await db.attendance.findUnique({
    where: { assignmentId_shiftId: { assignmentId: a.id, shiftId: shift.id } },
  });
  if (existing?.approvedAt) {
    throw new HttpError(
      409,
      'ALREADY_APPROVED',
      'This day is already approved; it can’t be changed here.',
    );
  }
  const clash = await db.assignment.findFirst({
    where: {
      candidateId: standby.candidateId,
      jobId: a.jobId,
      status: { in: ['OFFERED', 'CONFIRMED', 'COMPLETED'] },
      OR: [{ allDays: true }, { days: { some: { shiftId: shift.id } } }],
    },
  });
  if (clash)
    throw new HttpError(409, 'ALREADY_ON_SHIFT', 'That person is already working this day.');

  await db.attendance.upsert({
    where: { assignmentId_shiftId: { assignmentId: a.id, shiftId: shift.id } },
    create: { assignmentId: a.id, shiftId: shift.id, status: 'REPLACED', markedById: staffId },
    update: {
      status: 'REPLACED',
      checkIn: null,
      checkOut: null,
      hoursWorked: null,
      markedById: staffId,
    },
  });
  const replacement = await db.assignment.create({
    data: {
      candidateId: standby.candidateId,
      jobId: a.jobId,
      allDays: false,
      status: 'CONFIRMED',
      rate: standby.rate,
      role: a.role,
      respondedAt: new Date(),
      days: { create: { shiftId: shift.id } },
    },
  });
  return { replacement, original: a };
}
