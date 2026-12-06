import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import pg from 'pg';

/**
 * Before the test run: empty the test database and apply all migrations.
 * Refuses to run against any database whose name does not end in "_test", so a misconfigured
 * DATABASE_URL can never wipe real data.
 */
export default async function setup() {
  const url =
    process.env.TEST_DATABASE_URL ?? 'postgresql://pluggus:pluggus@localhost:5433/pluggus_test';
  const dbName = new URL(url).pathname.slice(1);
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to reset "${dbName}": the test database name must end in "_test".`);
  }

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  } finally {
    await client.end();
  }

  // Run Prisma's CLI with this Node directly: no shell, no argument concatenation.
  const prismaCli = resolve('node_modules/prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
