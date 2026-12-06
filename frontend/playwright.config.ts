import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests in a real browser against the real API and the test database (see e2e/README.md).
 * Ports 4101 and 5175 keep clear of the dev servers (4000, 5173).
 */
const API_PORT = 4101;
const WEB_PORT = 5175;
const WEB = `http://localhost:${WEB_PORT}`;
const API = `http://localhost:${API_PORT}`;
export const E2E_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://pluggus:pluggus@localhost:5433/pluggus_test';
export const E2E_PASSWORD = 'e2e-password-123';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: {
    baseURL: WEB,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npx tsx src/server.ts',
      cwd: '../backend',
      url: `${API}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(API_PORT),
        NODE_ENV: 'test',
        DATABASE_URL: E2E_DATABASE_URL,
        JWT_SECRET: randomBytes(48).toString('base64url'),
        CORS_ORIGIN: WEB,
        PUBLIC_SITE_URL: WEB,
        PUBLIC_API_URL: API,
        UPLOAD_DIR: join(tmpdir(), 'pluggus-e2e-uploads'),
        FACEBOOK_ENABLED: 'false',
      },
    },
    {
      command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${WEB_PORT} --strictPort`,
      url: WEB,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { VITE_API_URL: API },
    },
  ],
});
