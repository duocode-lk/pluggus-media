import { Router } from 'express';
import { requirePermission } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import { getOverview } from '../../services/overview.js';

export const overviewRouter = Router();

overviewRouter.get('/overview', requirePermission('overview.view'), async (_req, res) => {
  res.json(await getOverview(prisma));
});
