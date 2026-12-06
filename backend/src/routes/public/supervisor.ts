import { type Request, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { toDateKey } from '../../lib/dates.js';
import { HttpError } from '../../lib/errors.js';
import { formLimiter } from '../../lib/rate-limit.js';
import { logActivity } from '../../services/activity.js';
import { dayRoster } from '../../services/schedule.js';
import { hashToken } from '../../services/supervisor-links.js';

/**
 * The client's site supervisor: sees one day of one job and confirms the attendance, through a
 * link that expires. Names only: no phone numbers or other personal details.
 */
export const supervisorRouter = Router();

const tokenOf = (req: Request) =>
  z
    .string()
    .min(20)
    .max(100)
    .regex(/^[\w-]+$/)
    .catch('')
    .parse(req.params.token);

async function linkFor(token: string) {
  const link = token
    ? await prisma.supervisorLink.findUnique({ where: { tokenHash: hashToken(token) } })
    : null;
  if (!link || link.expiresAt <= new Date()) {
    throw new HttpError(
      404,
      'LINK_INVALID',
      'This link has expired or is not valid. Ask Pluggus Media for a new one.',
    );
  }
  return link;
}

async function view(link: { jobId: string; date: Date; usedAt: Date | null; expiresAt: Date }) {
  const date = toDateKey(link.date);
  const [day] = await dayRoster(prisma, date, link.jobId);
  if (!day) throw new HttpError(404, 'LINK_INVALID', 'There is no shift on this day any more.');
  return {
    date,
    expiresAt: link.expiresAt.toISOString(),
    confirmedAt: link.usedAt?.toISOString() ?? null,
    job: {
      title: day.job.title,
      client: day.job.client,
      district: day.job.district,
      siteAddress: day.job.siteAddress,
    },
    shift: { start: day.shift.start, end: day.shift.end, peopleNeeded: day.shift.peopleNeeded },
    people: day.people.map((p) => ({
      name: p.candidate.name,
      role: p.role,
      attendance: p.attendance && {
        status: p.attendance.status,
        checkIn: p.attendance.checkIn,
        checkOut: p.attendance.checkOut,
        supervisorConfirmed: p.attendance.supervisorConfirmed,
      },
    })),
  };
}

supervisorRouter.get('/supervisor/:token', async (req, res) => {
  const link = await linkFor(tokenOf(req));
  res.set('Cache-Control', 'no-store').json(await view(link));
});

supervisorRouter.post('/supervisor/:token/confirm', formLimiter, async (req, res) => {
  const link = await linkFor(tokenOf(req));
  const shift = await prisma.shift.findUnique({
    where: { jobId_date: { jobId: link.jobId, date: link.date } },
    select: { id: true },
  });
  if (!shift) throw new HttpError(404, 'LINK_INVALID', 'There is no shift on this day any more.');
  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const { count } = await tx.attendance.updateMany({
      where: { shiftId: shift.id, supervisorConfirmedAt: null },
      data: { supervisorConfirmedAt: now },
    });
    if (count === 0 && !link.usedAt) {
      throw new HttpError(
        409,
        'NOTHING_MARKED',
        'Pluggus Media hasn’t marked anyone yet. Please check again later.',
      );
    }
    const after = await tx.supervisorLink.update({ where: { id: link.id }, data: { usedAt: now } });
    await logActivity(tx, {
      staffUserId: null,
      entity: 'SupervisorLink',
      entityId: link.id,
      action: 'CONFIRM',
      after: { confirmed: count },
      ip: req.ip,
    });
    return after;
  });
  res.set('Cache-Control', 'no-store').json(await view(updated));
});
