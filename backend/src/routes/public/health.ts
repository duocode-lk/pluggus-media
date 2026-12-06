import { Router } from 'express';
import { prisma } from '../../db.js';

export const healthRouter = Router();

/** Liveness + database check, used by the frontend status line and uptime checks. */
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
