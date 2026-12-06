import type { Prisma } from '../generated/prisma/client.js';
import { fromDateKey, toDateKey } from '../lib/dates.js';
import { HttpError } from '../lib/errors.js';
import type { JobValues } from '../shared/admin.js';
import type { Db } from './db-types.js';
import { durationOf } from './job-shifts.js';

const day = (k: string | null) => (k ? fromDateKey(k) : null);

/** Form values → database fields, with the duration worked out from the dates. */
export function jobData(v: JobValues) {
  const customDates =
    v.workingDays === 'CUSTOM' ? [...new Set(v.customDates)].sort().map(fromDateKey) : [];
  const dates = {
    type: v.type,
    startDate: day(v.startDate),
    endDate: day(v.endDate),
    workingDays: v.workingDays,
    customDates,
    shiftStart: v.shiftStart,
    shiftEnd: v.shiftEnd,
    peoplePerDay: v.peoplePerDay,
  };
  return {
    ...dates,
    title: v.title,
    companyId: v.companyId,
    ownerId: v.ownerId,
    description: v.description,
    requirements: v.requirements,
    district: v.district,
    siteAddress: v.siteAddress,
    payBasis: v.payBasis,
    payRate: v.payRate,
    clientRate: v.clientRate,
    closingDate: day(v.closingDate),
    isFeatured: v.isFeatured,
    duration: durationOf(dates),
  } satisfies Prisma.JobUncheckedUpdateInput;
}

/** 400 with field messages when the chosen company or staff member doesn't exist. */
export async function checkJobLinks(db: Db, v: JobValues) {
  const fields: Record<string, string> = {};
  if (
    v.companyId &&
    !(await db.company.findFirst({ where: { id: v.companyId, deletedAt: null } }))
  ) {
    fields.companyId = 'Choose a company from the list';
  }
  if (v.ownerId && !(await db.staffUser.findFirst({ where: { id: v.ownerId, active: true } }))) {
    fields.ownerId = 'Choose a staff member from the list';
  }
  if (Object.keys(fields).length) {
    throw new HttpError(400, 'VALIDATION', 'Please check the highlighted fields', fields);
  }
}

export const adminJobInclude = {
  company: { select: { id: true, name: true, industry: true } },
  owner: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  _count: { select: { applications: true, shifts: true, assignments: true } },
} satisfies Prisma.JobInclude;

type AdminJobRow = Prisma.JobGetPayload<{ include: typeof adminJobInclude }>;

const key = (d: Date | null) => (d ? toDateKey(d) : null);

/** A job as the dashboard sees it: everything, with plain dates and numbers. */
export function toAdminJob(j: AdminJobRow) {
  return {
    id: j.id,
    slug: j.slug,
    title: j.title,
    type: j.type,
    status: j.status,
    description: j.description,
    requirements: j.requirements,
    district: j.district,
    siteAddress: j.siteAddress,
    startDate: key(j.startDate),
    endDate: key(j.endDate),
    workingDays: j.workingDays,
    duration: j.duration,
    customDates: j.customDates.map(toDateKey),
    shiftStart: j.shiftStart,
    shiftEnd: j.shiftEnd,
    peoplePerDay: j.peoplePerDay,
    payBasis: j.payBasis,
    payRate: Number(j.payRate),
    clientRate: j.clientRate === null ? null : Number(j.clientRate),
    closingDate: key(j.closingDate),
    isFeatured: j.isFeatured,
    publishedAt: j.publishedAt?.toISOString() ?? null,
    createdAt: j.createdAt.toISOString(),
    updatedAt: j.updatedAt.toISOString(),
    company: j.company,
    owner: j.owner,
    createdBy: j.createdBy,
    counts: j._count,
  };
}
export type AdminJob = ReturnType<typeof toAdminJob>;
