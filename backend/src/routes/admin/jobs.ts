import { Router } from 'express';
import { z } from 'zod';
import { requirePermission, staffOf } from '../../auth/middleware.js';
import { env } from '../../config/env.js';
import { prisma } from '../../db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { addDays, todayKey } from '../../lib/dates.js';
import { HttpError } from '../../lib/errors.js';
import { optionalEnum, paginate, parseQuery } from '../../lib/http.js';
import { jobSlug } from '../../lib/slug.js';
import { adminJobInclude, checkJobLinks, jobData, toAdminJob } from '../../services/admin-jobs.js';
import { facebookPostText, postToFacebook } from '../../services/facebook.js';
import { toPlanJob, syncJobShifts } from '../../services/job-shifts.js';
import { shiftCoverage } from '../../services/overview.js';
import { JOB_STATUSES, JOB_TRANSITIONS, jobInput, jobStatusInput } from '../../shared/admin.js';
import { JOB_TYPES } from '../../shared/constants.js';
import { audit, found, idOf, searchText } from './util.js';

export const jobsAdminRouter = Router();
const canManage = requirePermission('jobs.manage');

const keysOf = <T extends object>(o: T) =>
  Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];

const listQuery = z.object({
  q: searchText,
  status: optionalEnum(keysOf(JOB_STATUSES)),
  type: optionalEnum(keysOf(JOB_TYPES)),
  ownerId: z.string().max(40).optional(),
  companyId: z.string().max(40).optional(),
  sort: z.enum(['newest', 'start', 'title', 'closing']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

const ORDER: Record<string, Prisma.JobOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }],
  start: [{ startDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
  title: [{ title: 'asc' }],
  closing: [{ closingDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
};

jobsAdminRouter.get('/jobs', canManage, async (req, res) => {
  const q = parseQuery(listQuery, req);
  const where: Prisma.JobWhereInput = {
    deletedAt: null,
    status: q.status,
    type: q.type,
    ownerId: q.ownerId === 'me' ? staffOf(req).id : q.ownerId || undefined,
    companyId: q.companyId || undefined,
    ...(q.q && {
      OR: [
        { title: { contains: q.q, mode: 'insensitive' } },
        { district: { contains: q.q, mode: 'insensitive' } },
        { company: { name: { contains: q.q, mode: 'insensitive' } } },
      ],
    }),
  };
  const [total, rows] = await Promise.all([
    prisma.job.count({ where }),
    prisma.job.findMany({
      where,
      include: {
        ...adminJobInclude,
        applications: { where: { status: 'NEW' }, select: { id: true } },
      },
      orderBy: ORDER[q.sort],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  const data = rows.map((r) => ({ ...toAdminJob(r), newApplications: r.applications.length }));
  res.json(paginate(data, q.page, q.pageSize, total));
});

/** One job with its coverage for the next two weeks and its Facebook posts. */
jobsAdminRouter.get('/jobs/:id', canManage, async (req, res) => {
  const job = found(
    await prisma.job.findFirst({
      where: { id: idOf(req), deletedAt: null },
      include: {
        ...adminJobInclude,
        facebookPosts: { orderBy: { createdAt: 'desc' }, take: 5 },
        fromRequests: { select: { id: true, companyName: true, need: true } },
      },
    }),
    'Job',
  );
  const today = todayKey();
  const upcoming = await shiftCoverage(prisma, today, addDays(today, 13), job.id);
  const [placed, applicationsByStatus] = await Promise.all([
    prisma.assignment.count({
      where: { jobId: job.id, status: { in: ['CONFIRMED', 'COMPLETED'] } },
    }),
    prisma.application.groupBy({ by: ['status'], where: { jobId: job.id }, _count: true }),
  ]);
  res.json({
    job: toAdminJob(job),
    facebookPosts: job.facebookPosts.map((p) => ({
      id: p.id,
      text: p.text,
      status: p.status,
      error: p.error,
      createdAt: p.createdAt.toISOString(),
    })),
    fromRequests: job.fromRequests,
    coverage: upcoming.map(({ shiftId, date, start, end, coverage }) => ({
      shiftId,
      date,
      start,
      end,
      ...coverage,
    })),
    placed,
    applications: Object.fromEntries(applicationsByStatus.map((g) => [g.status, g._count])),
  });
});

jobsAdminRouter.post('/jobs', canManage, async (req, res) => {
  const values = jobInput.parse(req.body);
  await checkJobLinks(prisma, values);
  const staff = staffOf(req);
  const job = await prisma.$transaction(async (tx) => {
    const created = await tx.job.create({
      data: {
        ...jobData(values),
        ownerId: values.ownerId ?? staff.id,
        slug: jobSlug(values.title),
        status: 'DRAFT',
        createdById: staff.id,
      },
    });
    await syncJobShifts(tx, created.id, null);
    await audit(tx, req, 'Job', created.id, 'CREATE', null, created);
    return created;
  });
  res.status(201).json({ id: job.id });
});

jobsAdminRouter.put('/jobs/:id', canManage, async (req, res) => {
  const id = idOf(req);
  const values = jobInput.parse(req.body);
  await checkJobLinks(prisma, values);
  await prisma.$transaction(async (tx) => {
    const before = found(await tx.job.findFirst({ where: { id, deletedAt: null } }), 'Job');
    const after = await tx.job.update({ where: { id }, data: jobData(values) });
    await syncJobShifts(tx, id, toPlanJob(before));
    await audit(tx, req, 'Job', id, 'UPDATE', before, after);
  });
  res.json({ id });
});

/** Publish, close, mark filled, complete or reopen, following JOB_TRANSITIONS. */
jobsAdminRouter.post('/jobs/:id/status', canManage, async (req, res) => {
  const id = idOf(req);
  const { status } = jobStatusInput.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const before = found(await tx.job.findFirst({ where: { id, deletedAt: null } }), 'Job');
    if (!JOB_TRANSITIONS[before.status].includes(status)) {
      throw new HttpError(
        409,
        'BAD_TRANSITION',
        `A ${JOB_STATUSES[before.status].toLowerCase()} job can't become ${JOB_STATUSES[status].toLowerCase()}.`,
      );
    }
    if (status === 'OPEN' && Number(before.payRate) <= 0) {
      throw new HttpError(400, 'VALIDATION', 'Set the pay rate before publishing.', {
        payRate: 'Set the pay rate before publishing',
      });
    }
    await tx.job.update({
      where: { id },
      data: {
        status,
        ...(status === 'OPEN' && !before.publishedAt && { publishedAt: new Date() }),
      },
    });
    await audit(tx, req, 'Job', id, `STATUS_${status}`, { status: before.status }, { status });
  });
  res.json({ id, status });
});

/** A copy as a draft, without dates, so it can be planned again. */
jobsAdminRouter.post('/jobs/:id/duplicate', canManage, async (req, res) => {
  const source = found(
    await prisma.job.findFirst({ where: { id: idOf(req), deletedAt: null } }),
    'Job',
  );
  const staff = staffOf(req);
  const copy = await prisma.$transaction(async (tx) => {
    const created = await tx.job.create({
      data: {
        slug: jobSlug(source.title),
        title: `${source.title} (copy)`,
        companyId: source.companyId,
        type: source.type,
        description: source.description,
        requirements: source.requirements,
        district: source.district,
        siteAddress: source.siteAddress,
        workingDays: source.workingDays === 'CUSTOM' ? 'EVERY_DAY' : source.workingDays,
        duration: 'ONGOING',
        shiftStart: source.shiftStart,
        shiftEnd: source.shiftEnd,
        peoplePerDay: source.peoplePerDay,
        payBasis: source.payBasis,
        payRate: source.payRate,
        clientRate: source.clientRate,
        status: 'DRAFT',
        createdById: staff.id,
        ownerId: staff.id,
      },
    });
    await audit(tx, req, 'Job', created.id, 'DUPLICATE', { from: source.id }, created);
    return created;
  });
  res.status(201).json({ id: copy.id });
});

/** Removes a job from every list. Jobs with people assigned are completed or closed instead. */
jobsAdminRouter.delete('/jobs/:id', canManage, async (req, res) => {
  const id = idOf(req);
  await prisma.$transaction(async (tx) => {
    const job = found(
      await tx.job.findFirst({
        where: { id, deletedAt: null },
        include: { _count: { select: { assignments: true } } },
      }),
      'Job',
    );
    if (job._count.assignments > 0) {
      throw new HttpError(
        409,
        'JOB_IN_USE',
        'People have been assigned to this job. Close or complete it instead.',
      );
    }
    await tx.job.update({
      where: { id },
      data: { deletedAt: new Date(), status: job.status === 'OPEN' ? 'CLOSED' : job.status },
    });
    await audit(tx, req, 'Job', id, 'DELETE', job, null);
  });
  res.status(204).end();
});

/** "Post to Facebook": with FACEBOOK_ENABLED=false it records the text it would post. */
jobsAdminRouter.post('/jobs/:id/facebook', canManage, async (req, res) => {
  const job = found(
    await prisma.job.findFirst({ where: { id: idOf(req), deletedAt: null } }),
    'Job',
  );
  if (job.status !== 'OPEN') {
    throw new HttpError(409, 'JOB_NOT_OPEN', 'Publish the job before posting it to Facebook.');
  }
  const base = env.PUBLIC_API_URL ?? `${req.protocol}://${req.get('host')}`;
  const text = facebookPostText(
    {
      slug: job.slug,
      title: job.title,
      type: job.type,
      district: job.district,
      duration: job.duration,
      payBasis: job.payBasis,
      payRate: Number(job.payRate),
      closingDate: job.closingDate ? job.closingDate.toISOString().slice(0, 10) : null,
    },
    `${base.replace(/\/$/, '')}/api/share/jobs/${job.slug}`,
  );
  const result = await postToFacebook(text);
  const post = await prisma.$transaction(async (tx) => {
    const created = await tx.facebookPost.create({ data: { jobId: job.id, text, ...result } });
    await audit(tx, req, 'FacebookPost', created.id, 'CREATE', null, created);
    return created;
  });
  res.status(201).json({ id: post.id, status: post.status, text: post.text, error: post.error });
});
