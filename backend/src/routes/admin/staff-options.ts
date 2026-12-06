import { Router } from 'express';
import { prisma } from '../../db.js';

/** Active staff for "assigned to" and "staff in charge" pickers (any signed-in staff member). */
export const staffOptionsRouter = Router();

staffOptionsRouter.get('/staff/options', async (_req, res) => {
  const staff = await prisma.staffUser.findMany({
    where: { active: true },
    select: { id: true, name: true, role: true },
    orderBy: { name: 'asc' },
  });
  res.json(staff);
});
