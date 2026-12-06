import { Router } from 'express';
import { z } from 'zod';
import { requirePermission, staffOf } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { toDateKey } from '../../lib/dates.js';
import { HttpError } from '../../lib/errors.js';
import { optionalEnum, paginate, parseQuery } from '../../lib/http.js';
import { jobSlug } from '../../lib/slug.js';
import { durationOf, syncJobShifts } from '../../services/job-shifts.js';
import {
  MESSAGE_STATUSES,
  REQUEST_STATUSES,
  messageUpdate,
  requestUpdate,
} from '../../shared/admin.js';
import { SENDER_TYPES, SERVICE_NEEDS, type ServiceNeed } from '../../shared/constants.js';
import { audit, found, idOf, searchText } from './util.js';

/** Company requests and contact-form messages. */
export const inboxRouter = Router();

const enumKeys = <T extends object>(o: T) =>
  Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];
const key = (d: Date | null) => (d ? toDateKey(d) : null);

// ── Company requests ─────────────────────────────────────────────────────────────────────────
const requestQuery = z.object({
  q: searchText,
  status: optionalEnum(enumKeys(REQUEST_STATUSES)),
  need: optionalEnum(enumKeys(SERVICE_NEEDS)),
  assignedToId: z.string().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const requestInclude = {
  company: { select: { id: true, name: true } },
  assignedTo: { select: { id: true, name: true } },
  job: { select: { id: true, title: true, status: true } },
} satisfies Prisma.ServiceRequestInclude;

const toRequest = (r: Prisma.ServiceRequestGetPayload<{ include: typeof requestInclude }>) => ({
  ...r,
  startDate: key(r.startDate),
  endDate: key(r.endDate),
  consentAt: r.consentAt.toISOString(),
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

inboxRouter.get('/requests', requirePermission('requests.view'), async (req, res) => {
  const q = parseQuery(requestQuery, req);
  const where: Prisma.ServiceRequestWhereInput = {
    status: q.status,
    need: q.need,
    assignedToId: q.assignedToId === 'me' ? staffOf(req).id : q.assignedToId || undefined,
    ...(q.q && {
      OR: [
        { companyName: { contains: q.q, mode: 'insensitive' } },
        { contactName: { contains: q.q, mode: 'insensitive' } },
        { roleTitle: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };
  const [total, rows] = await Promise.all([
    prisma.serviceRequest.count({ where }),
    prisma.serviceRequest.findMany({
      where,
      include: requestInclude,
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  res.json(paginate(rows.map(toRequest), q.page, q.pageSize, total));
});

inboxRouter.get('/requests/:id', requirePermission('requests.view'), async (req, res) => {
  const r = found(
    await prisma.serviceRequest.findUnique({ where: { id: idOf(req) }, include: requestInclude }),
    'Request',
  );
  res.json(toRequest(r));
});

inboxRouter.patch('/requests/:id', requirePermission('requests.manage'), async (req, res) => {
  const id = idOf(req);
  const changes = requestUpdate.parse(req.body);
  if (changes.assignedToId) {
    found(
      await prisma.staffUser.findFirst({ where: { id: changes.assignedToId, active: true } }),
      'Staff member',
    );
  }
  const row = await prisma.$transaction(async (tx) => {
    const before = found(await tx.serviceRequest.findUnique({ where: { id } }), 'Request');
    const after = await tx.serviceRequest.update({
      where: { id },
      data: changes,
      include: requestInclude,
    });
    await audit(tx, req, 'ServiceRequest', id, 'UPDATE', before, changes);
    return after;
  });
  res.json(toRequest(row));
});

const JOB_TYPE_FOR: Partial<
  Record<ServiceNeed, 'PERMANENT' | 'PART_TIME' | 'PROMOTION' | 'EVENT'>
> = {
  PERMANENT_STAFF: 'PERMANENT',
  PART_TIME_STAFF: 'PART_TIME',
  PROMOTION: 'PROMOTION',
  EVENT: 'EVENT',
};

/**
 * Creates a draft job from a request, with the company (added if new) and its contact.
 * Pay starts from the default rates in Settings; staff check everything before publishing.
 */
inboxRouter.post(
  '/requests/:id/convert',
  requirePermission('requests.manage'),
  requirePermission('jobs.manage'),
  async (req, res) => {
    const id = idOf(req);
    const staff = staffOf(req);
    const jobId = await prisma.$transaction(async (tx) => {
      const r = found(await tx.serviceRequest.findUnique({ where: { id } }), 'Request');
      if (r.jobId) {
        throw new HttpError(
          409,
          'ALREADY_CONVERTED',
          'This request already has a job.',
          undefined,
          { jobId: r.jobId },
        );
      }
      const type = JOB_TYPE_FOR[r.need];
      if (!type)
        throw new HttpError(
          409,
          'NOT_A_JOB',
          "Advertising requests don't become jobs. Reply with a proposal instead.",
        );

      let companyId = r.companyId;
      if (!companyId) {
        const company = await tx.company.create({
          data: {
            name: r.companyName,
            kind: type === 'PERMANENT' || type === 'PART_TIME' ? 'EMPLOYER' : 'CLIENT',
            district: r.district,
            contacts: { create: { name: r.contactName, phone: r.phone, email: r.email } },
          },
        });
        companyId = company.id;
        await audit(tx, req, 'Company', company.id, 'CREATE', null, company);
      }
      const defaults = (await tx.setting.findUnique({ where: { key: 'payDefaults' } }))?.value as
        Record<string, number> | undefined;
      const payBasis = type === 'PERMANENT' ? 'PER_MONTH' : 'PER_DAY';
      const dates = {
        type,
        startDate: r.startDate,
        endDate: r.endDate,
        workingDays: 'EVERY_DAY' as const,
        customDates: [],
        shiftStart: type === 'PERMANENT' ? null : '09:00',
        shiftEnd: type === 'PERMANENT' ? null : '17:00',
        peoplePerDay: r.positions,
      };
      const title = r.roleTitle || `${SERVICE_NEEDS[r.need]} for ${r.companyName}`;
      const job = await tx.job.create({
        data: {
          ...dates,
          duration: durationOf(dates),
          slug: jobSlug(title),
          title,
          companyId,
          description:
            r.detail ||
            `${SERVICE_NEEDS[r.need]} requested by ${r.companyName}. Add the details before publishing.`,
          district: r.district,
          payBasis,
          payRate: defaults?.[payBasis] ?? 0,
          status: 'DRAFT',
          createdById: staff.id,
          ownerId: staff.id,
        },
      });
      await syncJobShifts(tx, job.id, null);
      await tx.serviceRequest.update({
        where: { id },
        data: { jobId: job.id, companyId, status: r.status === 'NEW' ? 'CONTACTED' : r.status },
      });
      await audit(tx, req, 'Job', job.id, 'CREATE_FROM_REQUEST', { requestId: id }, job);
      return job.id;
    });
    res.status(201).json({ jobId });
  },
);

// ── Messages ─────────────────────────────────────────────────────────────────────────────────
const messageQuery = z.object({
  q: searchText,
  status: optionalEnum(enumKeys(MESSAGE_STATUSES)),
  senderType: optionalEnum(enumKeys(SENDER_TYPES)),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const toMessage = (m: Prisma.MessageGetPayload<object>) => ({
  ...m,
  consentAt: m.consentAt.toISOString(),
  createdAt: m.createdAt.toISOString(),
  updatedAt: m.updatedAt.toISOString(),
});

inboxRouter.get('/messages', requirePermission('requests.view'), async (req, res) => {
  const q = parseQuery(messageQuery, req);
  const where: Prisma.MessageWhereInput = {
    status: q.status,
    senderType: q.senderType,
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: 'insensitive' } },
        { contact: { contains: q.q, mode: 'insensitive' } },
        { body: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };
  const [total, rows] = await Promise.all([
    prisma.message.count({ where }),
    prisma.message.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  res.json(paginate(rows.map(toMessage), q.page, q.pageSize, total));
});

inboxRouter.patch('/messages/:id', requirePermission('requests.manage'), async (req, res) => {
  const id = idOf(req);
  const { status } = messageUpdate.parse(req.body);
  const row = await prisma.$transaction(async (tx) => {
    const before = found(await tx.message.findUnique({ where: { id } }), 'Message');
    const after = await tx.message.update({ where: { id }, data: { status } });
    await audit(tx, req, 'Message', id, 'UPDATE', { status: before.status }, { status });
    return after;
  });
  res.json(toMessage(row));
});
