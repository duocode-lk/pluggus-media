import { Router } from 'express';
import { requireAuth } from '../../auth/middleware.js';
import { applicationsRouter } from './applications.js';
import { candidatesRouter } from './candidates.js';
import { companiesRouter } from './companies.js';
import { inboxRouter } from './inbox.js';
import { jobsAdminRouter } from './jobs.js';
import { overviewRouter } from './overview.js';
import { schedulingRouter } from './scheduling.js';
import { staffOptionsRouter } from './staff-options.js';

/** Everything under /api/admin needs a signed-in staff member; each route checks its permission. */
export const adminRouter = Router();
adminRouter.use(requireAuth);
adminRouter.use(overviewRouter);
adminRouter.use(jobsAdminRouter);
adminRouter.use(applicationsRouter);
adminRouter.use(candidatesRouter);
adminRouter.use(companiesRouter);
adminRouter.use(inboxRouter);
adminRouter.use(schedulingRouter);
adminRouter.use(staffOptionsRouter);
