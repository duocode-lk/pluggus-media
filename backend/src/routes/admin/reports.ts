import { type Request, Router } from 'express';
import { z } from 'zod';
import { staffOf } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import { sendCsv } from '../../lib/csv.js';
import { HttpError } from '../../lib/errors.js';
import { addDays, daysBetween, isDateKey, todayKey } from '../../lib/dates.js';
import { parseQuery } from '../../lib/http.js';
import { buildReport, reportCsv } from '../../services/reports.js';
import { REPORTS, type ReportKind } from '../../shared/admin.js';
import { can } from '../../shared/permissions.js';

/** Reports with a date range; coordinators see only the jobs they are in charge of. */
export const reportsRouter = Router();

const dateKey = z
  .string()
  .optional()
  .transform((v) => (v && isDateKey(v) ? v : undefined));
const rangeQuery = z.object({ from: dateKey, to: dateKey });

/** First day of the month five months back: six whole months up to today. */
const defaultFrom = (today: string) => {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7)) - 5;
  const yy = m <= 0 ? y - 1 : y;
  return `${yy}-${String(m <= 0 ? m + 12 : m).padStart(2, '0')}-01`;
};

function scopeOf(req: Request) {
  const staff = staffOf(req);
  const all = can(staff.role, 'reports.all');
  if (!all && !can(staff.role, 'reports.ownJobs')) {
    throw new HttpError(
      403,
      'FORBIDDEN',
      "Your role can't do this. Ask the owner if you need access.",
    );
  }
  const q = parseQuery(rangeQuery, req);
  const today = todayKey();
  const to = q.to ?? today;
  const from = q.from ?? defaultFrom(to);
  if (from > to) throw new HttpError(400, 'BAD_RANGE', 'The start date is after the end date.');
  if (daysBetween(from, to) > 3 * 366) {
    throw new HttpError(400, 'BAD_RANGE', 'Choose a period of three years or less.');
  }
  return { from, to, ownerId: all ? null : staff.id, ownJobsOnly: !all, nextDay: addDays(to, 1) };
}

const kindOf = (raw: unknown): ReportKind => {
  const k = z.enum(Object.keys(REPORTS) as [ReportKind, ...ReportKind[]]).safeParse(raw);
  if (!k.success) throw new HttpError(404, 'NOT_FOUND', 'Report not found');
  return k.data;
};

reportsRouter.get('/reports/:kind.csv', async (req, res) => {
  const scope = scopeOf(req);
  const report = await buildReport(prisma, kindOf(req.params.kind), scope);
  const { header, rows } = reportCsv(report);
  sendCsv(res, `${report.kind}-${report.from}-to-${report.to}.csv`, header, rows);
});

reportsRouter.get('/reports/:kind', async (req, res) => {
  const scope = scopeOf(req);
  const report = await buildReport(prisma, kindOf(req.params.kind), scope);
  res.json({ ...report, ownJobsOnly: scope.ownJobsOnly });
});
