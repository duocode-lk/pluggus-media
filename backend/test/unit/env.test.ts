import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const live = {
  NODE_ENV: 'production',
  DATABASE_URL:
    'postgresql://u:p@ep-sample-123-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require',
  JWT_SECRET: 'a'.repeat(48),
  CORS_ORIGIN: 'https://pluggus-demo.vercel.app',
  PUBLIC_SITE_URL: 'https://pluggus-demo.vercel.app',
  PUBLIC_API_URL: 'https://pluggus-media-api.vercel.app',
  BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_sample_token',
};
const s3 = {
  S3_ENDPOINT: 'https://0123456789abcdef.r2.cloudflarestorage.com',
  S3_BUCKET: 'pluggus-files-abc123',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'secret',
};

describe('environment settings', () => {
  it('accepts a complete live setup with Vercel Blob, or with an S3 bucket instead', () => {
    expect(parseEnv(live).NODE_ENV).toBe('production');
    const { BLOB_READ_WRITE_TOKEN: _blob, ...noBlob } = live;
    expect(parseEnv({ ...noBlob, ...s3 }).S3_FORCE_PATH_STYLE).toBe(false);
  });

  it('refuses to start in production without file storage, so files are never kept on a wiped disk', () => {
    const { BLOB_READ_WRITE_TOKEN: _blob, ...noBlob } = live;
    expect(() => parseEnv(noBlob)).toThrow(
      /BLOB_READ_WRITE_TOKEN: required in production: connect a Vercel Blob store/,
    );
    expect(() =>
      parseEnv({ ...noBlob, ...s3, S3_BUCKET: '', S3_SECRET_ACCESS_KEY: undefined }),
    ).toThrow(/S3_BUCKET: required for the S3 bucket[\s\S]*S3_SECRET_ACCESS_KEY: required/);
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
