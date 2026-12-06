import type { Prisma } from '../generated/prisma/client.js';
import { fromDateKey, toDateKey, todayKey } from '../lib/dates.js';

/** What the public website may see of a job. No client rates, staff, or exact site address. */
export const publicJobSelect = {
  slug: true,
  title: true,
  type: true,
  district: true,
  duration: true,
  payBasis: true,
  payRate: true,
  startDate: true,
  endDate: true,
  workingDays: true,
  customDates: true,
  shiftStart: true,
  shiftEnd: true,
  closingDate: true,
  isFeatured: true,
  publishedAt: true,
  status: true,
  company: { select: { industry: true } },
} satisfies Prisma.JobSelect;

export const publicJobDetailSelect = {
  ...publicJobSelect,
  description: true,
  requirements: true,
} satisfies Prisma.JobSelect;

type SummaryRow = Prisma.JobGetPayload<{ select: typeof publicJobSelect }>;
type DetailRow = Prisma.JobGetPayload<{ select: typeof publicJobDetailSelect }>;

const day = (d: Date | null) => (d ? toDateKey(d) : null);

/** Jobs listed on the board: open, not deleted, and not past their closing date. */
export function listableJobsWhere(today = todayKey()): Prisma.JobWhereInput {
  return {
    status: 'OPEN',
    deletedAt: null,
    OR: [{ closingDate: null }, { closingDate: { gte: fromDateKey(today) } }],
  };
}

export function toPublicJob(row: SummaryRow, today = todayKey()) {
  const closing = day(row.closingDate);
  return {
    slug: row.slug,
    title: row.title,
    type: row.type,
    district: row.district,
    duration: row.duration,
    payBasis: row.payBasis,
    payRate: Number(row.payRate),
    startDate: day(row.startDate),
    endDate: day(row.endDate),
    workingDays: row.workingDays,
    customDates: row.customDates.map(toDateKey),
    shiftStart: row.shiftStart,
    shiftEnd: row.shiftEnd,
    closingDate: closing,
    isFeatured: row.isFeatured,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    /** Shown instead of the client's name, which stays confidential. */
    companyLabel: row.company?.industry ?? null,
    acceptingApplications: row.status === 'OPEN' && (closing === null || closing >= today),
  };
}

export const toPublicJobDetail = (row: DetailRow, today = todayKey()) => ({
  ...toPublicJob(row, today),
  description: row.description,
  requirements: row.requirements,
});

export type PublicJob = ReturnType<typeof toPublicJob>;
export type PublicJobDetail = ReturnType<typeof toPublicJobDetail>;
