import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../db.js';
import { notFound } from '../../lib/errors.js';
import { optionalEnum, paginate, parseQuery } from '../../lib/http.js';
import { DISTRICTS, DURATIONS, JOB_TYPES, PAY_BASES } from '../../shared/constants.js';
import {
  listableJobsWhere,
  publicJobDetailSelect,
  publicJobSelect,
  toPublicJob,
  toPublicJobDetail,
} from '../../services/public-jobs.js';

export const jobsRouter = Router();

const keysOf = <T extends object>(o: T) =>
  Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  type: optionalEnum(keysOf(JOB_TYPES)),
  duration: optionalEnum(keysOf(DURATIONS)),
  district: optionalEnum(DISTRICTS),
  payBasis: optionalEnum(keysOf(PAY_BASES)),
  featured: z.enum(['1', 'true']).optional(),
  sort: z.enum(['newest', 'closing', 'featured']).default('newest'),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(24).default(12),
});

const ORDER: Record<'newest' | 'closing' | 'featured', Prisma.JobOrderByWithRelationInput[]> = {
  newest: [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
  closing: [
    { closingDate: { sort: 'asc', nulls: 'last' } },
    { publishedAt: { sort: 'desc', nulls: 'last' } },
  ],
  featured: [{ isFeatured: 'desc' }, { publishedAt: { sort: 'desc', nulls: 'last' } }],
};

/** GET /api/jobs — the public job board. */
jobsRouter.get('/jobs', async (req, res) => {
  const query = parseQuery(listQuery, req);
  const and: Prisma.JobWhereInput[] = [listableJobsWhere()];
  if (query.q) {
    const contains = { contains: query.q, mode: 'insensitive' as const };
    and.push({
      OR: [
        { title: contains },
        { description: contains },
        { requirements: contains },
        { district: contains },
        { company: { industry: contains } },
      ],
    });
  }
  if (query.type) and.push({ type: query.type });
  if (query.duration) and.push({ duration: query.duration });
  if (query.payBasis) and.push({ payBasis: query.payBasis });
  if (query.featured) and.push({ isFeatured: true });
  // Island-wide jobs are open to people in every district.
  if (query.district)
    and.push({
      district: {
        in: query.district === 'Island-wide' ? ['Island-wide'] : [query.district, 'Island-wide'],
      },
    });

  const where: Prisma.JobWhereInput = { AND: and };
  const [rows, total] = await Promise.all([
    prisma.job.findMany({
      where,
      select: publicJobSelect,
      orderBy: ORDER[query.sort],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.job.count({ where }),
  ]);
  res.json(
    paginate(
      rows.map((r) => toPublicJob(r)),
      query.page,
      query.pageSize,
      total,
    ),
  );
});

/** GET /api/jobs/:slug — one job, plus up to 3 related open jobs. Closed jobs still show (shared links). */
jobsRouter.get('/jobs/:slug', async (req, res) => {
  const slug = z.string().max(120).parse(req.params.slug);
  const row = await prisma.job.findFirst({
    where: { slug, deletedAt: null, status: { not: 'DRAFT' } },
    select: { ...publicJobDetailSelect, id: true },
  });
  if (!row) throw notFound('Job');

  const related = await prisma.job.findMany({
    where: {
      AND: [
        listableJobsWhere(),
        { id: { not: row.id } },
        { OR: [{ type: row.type }, { district: row.district }] },
      ],
    },
    select: publicJobSelect,
    orderBy: ORDER.newest,
    take: 3,
  });
  res.json({ job: toPublicJobDetail(row), related: related.map((r) => toPublicJob(r)) });
});
