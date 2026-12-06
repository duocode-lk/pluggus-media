import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { corsOrigins } from './config/env.js';
import { errorHandler, notFoundHandler } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { publicReadLimiter } from './lib/rate-limit.js';
import { supervisorRouter } from './routes/public/supervisor.js';
import { adminRouter } from './routes/admin/index.js';
import { authRouter } from './routes/admin/auth.js';
import { filesRouter } from './routes/public/files.js';
import { formsRouter } from './routes/public/forms.js';
import { healthRouter } from './routes/public/health.js';
import { jobsRouter } from './routes/public/jobs.js';
import { metaRouter } from './routes/public/meta.js';
import { settingsRouter } from './routes/public/settings.js';
import { shareRouter } from './routes/public/share.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Vercel sits in front as one proxy; needed for correct client IPs.
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: corsOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['Content-Disposition'],
      maxAge: 600,
    }),
  );
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  app.use(express.json({ limit: '200kb' }));

  const api = express.Router();
  api.use(healthRouter);
  // Public, read-only pages. The limiter is scoped to these paths so staff traffic is not counted.
  api.use(
    ['/jobs', '/meta', '/settings', '/share', '/sitemap.xml', '/files', '/supervisor'],
    publicReadLimiter,
  );
  api.use(
    metaRouter,
    settingsRouter,
    jobsRouter,
    shareRouter,
    filesRouter,
    formsRouter,
    supervisorRouter,
  );
  api.use(authRouter);
  api.use('/admin', adminRouter);
  app.use('/api', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
