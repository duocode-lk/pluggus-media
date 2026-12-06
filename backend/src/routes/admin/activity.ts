import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import { isDateKey } from '../../lib/dates.js';
import { pageQuery, paginate, parseQuery } from '../../lib/http.js';

/** Who changed what and when (owner; managers read). */
export const activityRouter = Router();
const canView = requirePermission('activity.view');

const dateKey = z
  .string()
  .optional()
  .transform((v) => (v && isDateKey(v) ? v : undefined));
const listQuery = pageQuery.extend({
  staffId: z.string().max(40).optional(),
  entity: z.string().max(40).optional(),
  from: dateKey,
  to: dateKey,
});

/** Keys never shown, even if a future change logs them by mistake. */
const SECRET = /hash|password|token/i;
function redact(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redact);
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, SECRET.test(k) ? '••••' : redact(x)]),
    );
  }
  return v;
}

activityRouter.get('/activity', canView, async (req, res) => {
  const q = parseQuery(listQuery, req);
  const where = {
    ...(q.staffId && { staffUserId: q.staffId === 'none' ? null : q.staffId }),
    ...(q.entity && { entity: q.entity }),
    ...((q.from || q.to) && {
      createdAt: {
        ...(q.from && { gte: new Date(`${q.from}T00:00:00+05:30`) }),
        ...(q.to && { lt: new Date(new Date(`${q.to}T00:00:00+05:30`).getTime() + 86_400_000) }),
      },
    }),
  };
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: { staffUser: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
    prisma.activityLog.count({ where }),
  ]);
  res.json(
    paginate(
      rows.map((r) => ({
        id: r.id,
        at: r.createdAt.toISOString(),
        staff: r.staffUser?.name ?? null,
        entity: r.entity,
        entityId: r.entityId,
        action: r.action,
        before: redact(r.before),
        after: redact(r.after),
        ip: r.ip,
      })),
      q.page,
      q.pageSize,
      total,
    ),
  );
});

/** The kinds of record that appear in the log, for the filter. */
activityRouter.get('/activity/entities', canView, async (_req, res) => {
  const rows = await prisma.activityLog.findMany({
    distinct: ['entity'],
    select: { entity: true },
    orderBy: { entity: 'asc' },
  });
  res.json(rows.map((r) => r.entity));
});
