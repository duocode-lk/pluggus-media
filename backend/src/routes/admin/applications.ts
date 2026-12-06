import { Router } from 'express';
import { z } from 'zod';
import { requirePermission, staffOf } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { optionalEnum, paginate, parseQuery } from '../../lib/http.js';
import {
  APPLICATION_STATUSES,
  applicationBulkUpdate,
  applicationUpdate,
} from '../../shared/admin.js';
import { audit, found, idOf, searchText } from './util.js';

export const applicationsRouter = Router();
const canManage = requirePermission('applications.manage');

const statuses = Object.keys(APPLICATION_STATUSES) as [
  keyof typeof APPLICATION_STATUSES,
  ...(keyof typeof APPLICATION_STATUSES)[],
];
const listQuery = z.object({
  q: searchText,
  status: optionalEnum(statuses),
  jobId: z.string().max(40).optional(),
  assignedToId: z.string().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const include = {
  candidate: {
    select: {
      id: true,
      name: true,
      phone: true,
      district: true,
      isPromoter: true,
      cvKey: true,
      status: true,
    },
  },
  job: { select: { id: true, title: true, slug: true, status: true } },
  assignedTo: { select: { id: true, name: true } },
} satisfies Prisma.ApplicationInclude;
type Row = Prisma.ApplicationGetPayload<{ include: typeof include }>;

const toRow = ({ candidate: { cvKey, ...candidate }, ...a }: Row) => ({
  id: a.id,
  status: a.status,
  message: a.message,
  source: a.source,
  createdAt: a.createdAt.toISOString(),
  candidate: { ...candidate, hasCv: Boolean(cvKey) },
  job: a.job,
  assignedTo: a.assignedTo,
});

/** Applications with counts per status (for the pipeline tabs) under the same filters. */
applicationsRouter.get('/applications', canManage, async (req, res) => {
  const q = parseQuery(listQuery, req);
  const base: Prisma.ApplicationWhereInput = {
    jobId: q.jobId || undefined,
    assignedToId:
      q.assignedToId === 'me'
        ? staffOf(req).id
        : q.assignedToId === 'none'
          ? null
          : q.assignedToId || undefined,
    candidate: { deletedAt: null },
    job: { deletedAt: null },
    ...(q.q && {
      OR: [
        { candidate: { name: { contains: q.q, mode: 'insensitive' } } },
        { candidate: { phone: { contains: q.q.replace(/\D/g, '').replace(/^0/, '') || q.q } } },
        { job: { title: { contains: q.q, mode: 'insensitive' } } },
      ],
    }),
  };
  const where = { ...base, status: q.status };
  const [total, rows, groups] = await Promise.all([
    prisma.application.count({ where }),
    prisma.application.findMany({
      where,
      include,
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
    prisma.application.groupBy({ by: ['status'], where: base, _count: true }),
  ]);
  res.json({
    ...paginate(rows.map(toRow), q.page, q.pageSize, total),
    counts: Object.fromEntries(groups.map((g) => [g.status, g._count])),
  });
});

applicationsRouter.patch('/applications/:id', canManage, async (req, res) => {
  const id = idOf(req);
  const changes = applicationUpdate.parse(req.body);
  if (changes.assignedToId) {
    found(
      await prisma.staffUser.findFirst({ where: { id: changes.assignedToId, active: true } }),
      'Staff member',
    );
  }
  const row = await prisma.$transaction(async (tx) => {
    const before = found(await tx.application.findUnique({ where: { id } }), 'Application');
    const after = await tx.application.update({ where: { id }, data: changes, include });
    await audit(tx, req, 'Application', id, 'UPDATE', before, changes);
    return after;
  });
  res.json(toRow(row));
});

applicationsRouter.post('/applications/bulk', canManage, async (req, res) => {
  const { ids, status } = applicationBulkUpdate.parse(req.body);
  const count = await prisma.$transaction(async (tx) => {
    const rows = await tx.application.findMany({
      where: { id: { in: ids } },
      select: { id: true, status: true },
    });
    await tx.application.updateMany({
      where: { id: { in: rows.map((r) => r.id) } },
      data: { status },
    });
    for (const r of rows)
      await audit(tx, req, 'Application', r.id, 'UPDATE', { status: r.status }, { status });
    return rows.length;
  });
  res.json({ updated: count });
});
