import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { E2E_DATABASE_URL, E2E_PASSWORD } from '../playwright.config';

/**
 * Brings the test database up to date and fills it with the sample data (jobs around today,
 * the four staff logins). Refuses any database whose name doesn't end in "_test".
 */
export default function setup() {
  const name = new URL(E2E_DATABASE_URL).pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to seed "${name}": the e2e database name must end in "_test".`);
  }
  const backend = resolve(import.meta.dirname, '../../backend');
  const env = {
    ...process.env,
    DATABASE_URL: E2E_DATABASE_URL,
    SEED_PASSWORD: E2E_PASSWORD,
    // The API's settings need one; the seed never signs anything with it.
    JWT_SECRET: randomBytes(48).toString('base64url'),
  };
  const run = (script: string, args: string[]) =>
    execFileSync(process.execPath, [resolve(backend, script), ...args], {
      cwd: backend,
      env,
      stdio: 'pipe',
    });
  run('node_modules/prisma/build/index.js', ['migrate', 'deploy']);
  run('node_modules/tsx/dist/cli.mjs', ['prisma/seed.ts']);
}
