import { Router } from 'express';
import { prisma } from '../../db.js';

export const healthRouter = Router();

/** Liveness + database check, used by Railway and the frontend status line. */
healthRouter.get('/health', async (_req, res) => {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      database: 'ok',
      latencyMs: Date.now() - started,
      time: new Date().toISOString(),
    });
  } catch {
    res
      .status(503)
      .json({ status: 'error', database: 'unreachable', time: new Date().toISOString() });
  }
});
