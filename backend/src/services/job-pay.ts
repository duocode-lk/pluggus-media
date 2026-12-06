import { HttpError } from '../lib/errors.js';
import { shiftHours } from '../lib/dates.js';
import { roundMoney } from '../lib/money.js';
import type { Db } from './db-types.js';
import { type Earnings, type WorkedShift, computeBilling, computePay } from './earnings.js';

export interface PayRow {
  assignmentId: string;
  candidate: { id: string; name: string; phone: string };
  assignmentStatus: string;
  rate: number;
  /** Marks on past shifts still waiting for approval (not counted yet). */
  waiting: number;
  days: number;
  hours: number;
  amount: number;
  billing: Earnings | null;
  line: {
    id: string;
    status: 'PENDING' | 'APPROVED' | 'PAID';
    approvedBy: string | null;
    approvedAt: string | null;
    paidAt: string | null;
    reference: string | null;
  } | null;
}

export interface JobPay {
  job: {
    id: string;
    title: string;
    payBasis: string;
    payRate: number;
    clientRate: number | null;
    client: string | null;
  };
  rows: PayRow[];
  totals: {
    pay: number;
    pending: number;
    approved: number;
    paid: number;
    billable: number | null;
    billableDays: number;
    billableHours: number;
    waiting: number;
  };
}

const sum = (xs: number[]) => roundMoney(xs.reduce((a, b) => a + b, 0));

/**
 * Pay and client billing for every worker on a job, from approved attendance. A worker's stored
 * pay line wins (it is frozen once paid); without one the figures are worked out the same way.
 * Only people with marks or a pay line are listed.
 */
export async function jobPay(db: Db, jobId: string): Promise<JobPay> {
  const job = await db.job.findFirst({
    where: { id: jobId, deletedAt: null },
    include: {
      company: { select: { name: true } },
      _count: { select: { shifts: true } },
      assignments: {
        include: {
          candidate: { select: { id: true, name: true, phone: true } },
          _count: { select: { days: true } },
          attendance: { include: { shift: { select: { start: true, end: true } } } },
          payLine: { include: { approvedBy: { select: { name: true } } } },
        },
        orderBy: { candidate: { name: 'asc' } },
      },
    },
  });
  if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job not found');
  const clientRate = job.clientRate === null ? null : Number(job.clientRate);

  const rows: PayRow[] = job.assignments
    .filter((a) => a.attendance.length > 0 || a.payLine)
    .map((a) => {
      const worked: WorkedShift[] = a.attendance.map((r) => ({
        status: r.status,
        hoursWorked: r.hoursWorked === null ? null : Number(r.hoursWorked),
        shiftHours: shiftHours(r.shift.start, r.shift.end),
        approved: r.approvedAt !== null,
      }));
      const scheduled = a.allDays ? job._count.shifts : a._count.days;
      const pay = computePay(job.payBasis, Number(a.rate), worked, scheduled);
      const line = a.payLine;
      return {
        assignmentId: a.id,
        candidate: a.candidate,
        assignmentStatus: a.status,
        rate: Number(a.rate),
        waiting: a.attendance.filter((r) => r.approvedAt === null && r.status !== 'REPLACED')
          .length,
        days: line ? Number(line.daysWorked) : pay.daysWorked,
        hours: line ? Number(line.hoursWorked) : pay.hoursWorked,
        amount: line ? Number(line.amount) : pay.amount,
        billing: computeBilling(job.payBasis, clientRate, worked, scheduled),
        line: line && {
          id: line.id,
          status: line.status,
          approvedBy: line.approvedBy?.name ?? null,
          approvedAt: line.approvedAt?.toISOString() ?? null,
          paidAt: line.paidAt?.toISOString() ?? null,
          reference: line.reference,
        },
      };
    });

  const by = (s: string) =>
    sum(rows.filter((r) => (r.line?.status ?? 'PENDING') === s).map((r) => r.amount));
  return {
    job: {
      id: job.id,
      title: job.title,
      payBasis: job.payBasis,
      payRate: Number(job.payRate),
      clientRate,
      client: job.company?.name ?? null,
    },
    rows,
    totals: {
      pay: sum(rows.map((r) => r.amount)),
      pending: by('PENDING'),
      approved: by('APPROVED'),
      paid: by('PAID'),
      billable: clientRate === null ? null : sum(rows.map((r) => r.billing?.amount ?? 0)),
      billableDays:
        Math.round(rows.reduce((n, r) => n + (r.billing?.daysWorked ?? 0), 0) * 100) / 100,
      billableHours:
        Math.round(rows.reduce((n, r) => n + (r.billing?.hoursWorked ?? 0), 0) * 100) / 100,
      waiting: rows.reduce((n, r) => n + r.waiting, 0),
    },
  };
}
