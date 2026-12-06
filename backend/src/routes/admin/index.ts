import { Router } from 'express';
import { requireAuth } from '../../auth/middleware.js';
import { overviewRouter } from './overview.js';

/** Everything under /api/admin needs a signed-in staff member; each route checks its permission. */
export const adminRouter = Router();
adminRouter.use(requireAuth);
adminRouter.use(overviewRouter);
