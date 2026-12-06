import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const live = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://u:p@postgres.railway.internal:5432/railway',
  JWT_SECRET: 'a'.repeat(48),
  CORS_ORIGIN: 'https://pluggus-demo.vercel.app',
  PUBLIC_SITE_URL: 'https://pluggus-demo.vercel.app',
  PUBLIC_API_URL: 'https://pluggus-api.up.railway.app',
  S3_ENDPOINT: 'https://t3.storageapi.dev',
  S3_BUCKET: 'pluggus-files-abc123',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'secret',
};

describe('environment settings', () => {
  it('accepts a complete live setup, with virtual-hosted bucket addresses by default', () => {
    const env = parseEnv(live);
    expect(env.NODE_ENV).toBe('production');
    expect(env.S3_FORCE_PATH_STYLE).toBe(false);
  });

  it('refuses to start in production without the bucket, so files are never kept on a wiped disk', () => {
    expect(() => parseEnv({ ...live, S3_BUCKET: '', S3_SECRET_ACCESS_KEY: undefined })).toThrow(
      /S3_BUCKET: required in production[\s\S]*S3_SECRET_ACCESS_KEY: required/,
    );
  });

  it('refuses localhost addresses and the example secret in production', () => {
    const { PUBLIC_SITE_URL: _site, ...noSite } = live;
    expect(() => parseEnv(noSite)).toThrow(/PUBLIC_SITE_URL: must be the live address/);
    expect(() => parseEnv({ ...live, CORS_ORIGIN: 'http://localhost:5173' })).toThrow(
      /CORS_ORIGIN: must be the live address/,
    );
    expect(() => parseEnv({ ...live, PUBLIC_API_URL: undefined })).toThrow(
      /PUBLIC_API_URL: required in production/,
    );
    expect(() =>
      parseEnv({ ...live, JWT_SECRET: 'change-me-to-a-long-random-string-at-least-32-chars' }),
    ).toThrow(/JWT_SECRET: still the example value/);
  });

  it('keeps the easy defaults in development', () => {
    const env = parseEnv({ DATABASE_URL: live.DATABASE_URL, JWT_SECRET: live.JWT_SECRET });
    expect(env.NODE_ENV).toBe('development');
    expect(env.PUBLIC_SITE_URL).toBe('http://localhost:5173');
  });
});
