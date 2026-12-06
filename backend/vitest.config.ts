import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    // API tests share one database, so test files run one at a time.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? 'postgresql://pluggus:pluggus@localhost:5433/pluggus_test',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-validation',
      CORS_ORIGIN: 'http://localhost:5173',
      PUBLIC_SITE_URL: 'http://localhost:5173',
      S3_BUCKET: '',
      UPLOAD_DIR: join(tmpdir(), 'pluggus-test-uploads'),
      FACEBOOK_ENABLED: 'false',
    },
  },
});
