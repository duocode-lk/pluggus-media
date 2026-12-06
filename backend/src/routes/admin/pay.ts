import { Router } from 'express';
import { requirePermission, staffOf } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import { sendCsv } from '../../lib/csv.js';
import { HttpError } from '../../lib/errors.js';
import { jobPay } from '../../services/job-pay.js';
import { PAY_STATUSES, payPaidInput } from '../../shared/admin.js';
import { PAY_SUFFIX } from '../../shared/constants.js';
import { audit, found, idOf } from './util.js';

/** Pay & billing tab: what each worker is owed, approval, payment, and the client total. */
export const payRouter = Router();
const canPay = requirePermission('pay.approve');

payRouter.get('/jobs/:id/pay', canPay, async (req, res) => {
  res.json(await jobPay(prisma, idOf(req)));
});

payRouter.get('/jobs/:id/pay.csv', canPay, async (req, res) => {
  const p = await jobPay(prisma, idOf(req));
  const suffix = PAY_SUFFIX[p.job.payBasis as keyof typeof PAY_SUFFIX];
  const billed = p.job.clientRate !== null;
  sendCsv(
    res,
    `pay-${p.job.title.toLowerCase().slice(0, 40)}.csv`,
    [
      'Name',
      'Phone',
      `Rate (LKR ${suffix})`,
      'Days',
      'Hours',
      'Pay (LKR)',
      'Pay status',
      'Paid on',
      'Reference',
      'Marks waiting',
      ...(billed ? ['Billable days', 'Billable hours', 'Bill (LKR)'] : []),
    ],
    [
      ...p.rows.map((r) => [
        r.candidate.name,
        r.candidate.phone,
        r.rate,
        r.days,
        r.hours,
        r.amount,
        PAY_STATUSES[r.line?.status ?? 'PENDING'],
        r.line?.paidAt?.slice(0, 10),
        r.line?.reference,
        r.waiting,
        ...(billed ? [r.billing?.daysWorked, r.billing?.hoursWorked, r.billing?.amount] : []),
      ]),
      [
        'Total',
        '',
        '',
        '',
        '',
        p.totals.pay,
        '',
        '',
        '',
        p.totals.waiting,
        ...(billed ? [p.totals.billableDays, p.totals.billableHours, p.totals.billable] : []),
      ],
    ],
  );
});

/** Marks on past shifts that still need approving: pay can't be approved before them. */
const waitingMarks = (assignmentId: string) =>
  prisma.attendance.count({
    where: { assignmentId, approvedAt: null, status: { not: 'REPLACED' } },
  });

payRouter.post('/pay-lines/:id/approve', canPay, async (req, res) => {
  const id = idOf(req);
  const line = found(await prisma.payLine.findUnique({ where: { id } }), 'Pay line');
  if (line.status !== 'PENDING') {
    throw new HttpError(409, 'NOT_PENDING', 'This pay is already approved.');
  }
  if ((await waitingMarks(line.assignmentId)) > 0) {
    throw new HttpError(409, 'MARKS_WAITING', 'Approve this person’s attendance first.');
  }
  const after = await prisma.$transaction(async (tx) => {
    const updated = await tx.payLine.update({
      where: { id },
      data: { status: 'APPROVED', approvedById: staffOf(req).id, approvedAt: new Date() },
    });
    await audit(tx, req, 'PayLine', id, 'APPROVE', line, updated);
    return updated;
  });
  res.json({ id, status: after.status });
});

/** Approves every pending line on the job whose attendance is all approved. */
payRouter.post('/jobs/:id/pay/approve', canPay, async (req, res) => {
  const jobId = idOf(req);
  const lines = await prisma.payLine.findMany({
    where: { status: 'PENDING', assignment: { jobId } },
    include: {
      assignment: {
        select: {
          _count: {
            select: { attendance: { where: { approvedAt: null, status: { not: 'REPLACED' } } } },
          },
        },
      },
    },
  });
  const ready = lines.filter((l) => l.assignment._count.attendance === 0);
  if (ready.length === 0) {
    throw new HttpError(409, 'NOTHING_TO_APPROVE', 'No pay is ready to approve.');
  }
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    for (const l of ready) {
      await tx.payLine.update({
        where: { id: l.id },
        data: { status: 'APPROVED', approvedById: staffOf(req).id, approvedAt: now },
      });
      await audit(
        tx,
        req,
        'PayLine',
        l.id,
        'APPROVE',
        { status: 'PENDING' },
        { status: 'APPROVED' },
      );
    }
  });
  res.json({ approved: ready.length, skipped: lines.length - ready.length });
});

payRouter.post('/pay-lines/:id/paid', canPay, async (req, res) => {
  const id = idOf(req);
  const { reference } = payPaidInput.parse(req.body);
  const line = found(await prisma.payLine.findUnique({ where: { id } }), 'Pay line');
  if (line.status !== 'APPROVED') {
    throw new HttpError(409, 'NOT_APPROVED', 'Approve the pay before marking it paid.');
  }
  const after = await prisma.$transaction(async (tx) => {
    const updated = await tx.payLine.update({
      where: { id },
      data: { status: 'PAID', paidAt: new Date(), reference },
    });
    await audit(tx, req, 'PayLine', id, 'PAID', line, updated);
    return updated;
  });
  res.json({ id, status: after.status });
});
