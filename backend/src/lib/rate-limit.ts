import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { PostgresStore } from './rate-limit-store.js';

const tooMany = (message: string) => ({ error: { code: 'RATE_LIMITED', message } });

/**
 * `shared` limits keep their counts in Postgres, so they hold across every copy of the API on
 * Vercel. The rest count in memory: per copy, which is enough to stop runaway loops.
 */
const limiter = (
  windowMinutes: number,
  limit: number,
  message: string,
  shared?: { name: string },
) =>
  rateLimit({
    ...(shared && { store: new PostgresStore(`${shared.name}:`) }),
    windowMs: windowMinutes * 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: tooMany(message),
    // Tests make many requests from one address.
    skip: () => env.NODE_ENV === 'test',
  });

/** Public pages: generous, stops scraping loops. */
export const publicReadLimiter = limiter(
  15,
  900,
  'Too many requests. Please wait a few minutes and try again.',
);
/** Public forms: a person sends a handful; bots send hundreds. */
export const formLimiter = limiter(
  60,
  20,
  'Too many submissions from your connection. Please try again in an hour.',
  { name: 'forms' },
);
/** Staff login. */
export const loginLimiter = limiter(
  15,
  10,
  'Too many sign-in attempts. Please wait 15 minutes and try again.',
  { name: 'login' },
);
