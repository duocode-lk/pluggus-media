import express from 'express';
import { rateLimit } from 'express-rate-limit';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db.js';
import { PostgresStore } from '../../src/lib/rate-limit-store.js';

/** A tiny app with one limited route: each call is a separate copy of the API, as on Vercel. */
function copyOfApi(windowMs: number, limit: number) {
  const app = express();
  app.set('trust proxy', 1);
  app.post(
    '/login',
    rateLimit({ windowMs, limit, store: new PostgresStore('test-login:') }),
    (_req, res) => {
      res.json({ ok: true });
    },
  );
  return app;
}
const attempt = (app: express.Express, ip = '203.0.113.7') =>
  request(app).post('/login').set('X-Forwarded-For', ip);

beforeEach(async () => {
  await prisma.rateLimit.deleteMany();
});

describe('rate limits kept in Postgres', () => {
  it('holds across separate copies of the API', async () => {
    const first = copyOfApi(60_000, 3);
    const second = copyOfApi(60_000, 3);
    expect((await attempt(first)).status).toBe(200);
    expect((await attempt(second)).status).toBe(200);
    expect((await attempt(first)).status).toBe(200);
    expect((await attempt(second)).status).toBe(429);
    // Another address has its own count.
    expect((await attempt(first, '198.51.100.2')).status).toBe(200);
  });

  it('starts a fresh count once the window has passed', async () => {
    const app = copyOfApi(300, 1);
    expect((await attempt(app)).status).toBe(200);
    expect((await attempt(app)).status).toBe(429);
    await new Promise((r) => setTimeout(r, 400));
    expect((await attempt(app)).status).toBe(200);
  });

  it('counts requests that arrive at the same moment exactly once each', async () => {
    const store = new PostgresStore('test-burst:');
    const results = await Promise.all(Array.from({ length: 10 }, () => store.increment('x')));
    expect(results.map((r) => r.totalHits).sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    await store.resetKey('x');
    expect((await store.increment('x')).totalHits).toBe(1);
  });
});
