import { PrismaPg } from '@prisma/adapter-pg';
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { PrismaClient } from './generated/prisma/client.js';
import { env } from './config/env.js';

/**
 * On Vercel, DATABASE_URL is Neon's pooled address. Idle connections close after 5 seconds, and
 * attachDatabasePool keeps a function alive until they have (it does nothing outside Vercel).
 */
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, idleTimeoutMillis: 5_000 });
attachDatabasePool(pool);

export const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
