import type { IncrementResponse, Options, Store } from 'express-rate-limit';
import { prisma } from '../db.js';

/**
 * Keeps rate-limit counts in Postgres. On Vercel the API runs as many short-lived copies, each with
 * its own memory, so counts kept in memory would let someone try far more passwords than allowed.
 */
export class PostgresStore implements Store {
  private windowMs = 60_000;

  constructor(readonly prefix: string) {}

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<IncrementResponse> {
    // One statement, so two requests at the same moment can't both start a fresh window.
    const [row] = await prisma.$queryRaw<{ hits: number; resetAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "hits", "resetAt")
      VALUES (${this.prefix + key}, 1, now() + ${this.windowMs}::int * interval '1 millisecond')
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "RateLimit"."resetAt" <= now() THEN 1 ELSE "RateLimit"."hits" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now() THEN EXCLUDED."resetAt"
                         ELSE "RateLimit"."resetAt" END
      RETURNING "hits", "resetAt"`;
    if (!row) throw new Error('Rate limit count was not returned');
    if (Math.random() < 0.02) void this.sweep();
    return { totalHits: row.hits, resetTime: row.resetAt };
  }

  async decrement(key: string) {
    await prisma.$executeRaw`
      UPDATE "RateLimit" SET "hits" = GREATEST("hits" - 1, 0) WHERE "key" = ${this.prefix + key}`;
  }

  async resetKey(key: string) {
    await prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "key" = ${this.prefix + key}`;
  }

  /** Removes finished windows so the table stays small. */
  private async sweep() {
    await prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < now()`.catch(() => {});
  }
}
