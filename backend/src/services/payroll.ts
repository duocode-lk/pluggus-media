import type { PayLine } from '../generated/prisma/client.js';
import { shiftHours } from '../lib/dates.js';
import type { Db } from './db-types.js';
import { type Earnings, type WorkedShift, computeBilling, computePay } from './earnings.js';

export interface AssignmentEarnings {
  pay: Earnings;
  /** null when the job has no client rate. */
  billing: Earnings | null;
  scheduledShifts: number;
}

/** Pay and client billing for one assignment, from its attendance (approved rows only count). */
export async function assignmentEarnings(
  db: Db,
  assignmentId: string,
): Promise<AssignmentEarnings> {
  const a = await db.assignment.findUniqueOrThrow({
    where: { id: assignmentId },
    include: {
      job: { select: { payBasis: true, clientRate: true, _count: { select: { shifts: true } } } },
      _count: { select: { days: true } },
      attendance: { include: { shift: { select: { start: true, end: true } } } },
    },
  });
  const worked: WorkedShift[] = a.attendance.map((row) => ({
    status: row.status,
    hoursWorked: row.hoursWorked === null ? null : Number(row.hoursWorked),
    shiftHours: shiftHours(row.shift.start, row.shift.end),
    approved: row.approvedAt !== null,
  }));
  const scheduledShifts = a.allDays ? a.job._count.shifts : a._count.days;
  const clientRate = a.job.clientRate === null ? null : Number(a.job.clientRate);
  return {
    pay: computePay(a.job.payBasis, Number(a.rate), worked, scheduledShifts),
    billing: computeBilling(a.job.payBasis, clientRate, worked, scheduledShifts),
    scheduledShifts,
  };
}

/**
 * Recalculates an assignment's pay line from approved attendance. Creates it when there is
 * approved attendance; an APPROVED line whose amount changes goes back to PENDING for re-approval.
 * PAID lines are never changed.
 */
export async function recalculatePayLine(db: Db, assignmentId: string): Promise<PayLine | null> {
  const current = await db.payLine.findUnique({ where: { assignmentId } });
  if (current?.status === 'PAID') return current;

  const { pay } = await assignmentEarnings(db, assignmentId);
  if (!current && pay.daysWorked === 0 && pay.hoursWorked === 0) return null;

  const values = { daysWorked: pay.daysWorked, hoursWorked: pay.hoursWorked, amount: pay.amount };
  if (!current) return db.payLine.create({ data: { assignmentId, ...values } });

  const amountChanged = Number(current.amount) !== pay.amount;
  return db.payLine.update({
    where: { assignmentId },
    data: {
      ...values,
      ...(amountChanged && current.status === 'APPROVED'
        ? { status: 'PENDING', approvedById: null, approvedAt: null }
        : {}),
    },
  });
}
