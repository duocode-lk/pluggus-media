import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0', ''])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  // Vercel sets VERCEL=1, so a deployment (production or preview) never runs in development mode.
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default(process.env.VERCEL ? 'production' : 'development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  PUBLIC_SITE_URL: z.url().default('http://localhost:5173'),
  /** The API's own public address, used in links it hands out (Facebook posts). Optional locally. */
  PUBLIC_API_URL: z.url().optional(),
  SEED_PASSWORD: z.string().optional(),
  /** Folder for CVs and photos when no Blob store or bucket is set (development). */
  UPLOAD_DIR: z.string().default('uploads'),
  /** Vercel Blob store for CVs and photos; Vercel adds it when a Blob store is connected. */
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  /** Optional alternative to Blob: an S3-compatible bucket (Cloudflare R2, AWS). Path-style if true. */
  S3_FORCE_PATH_STYLE: bool,
  FACEBOOK_ENABLED: bool,
});

const S3_SETTINGS = [
  'S3_BUCKET',
  'S3_ENDPOINT',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
] as const;

/**
 * Settings that work locally but would break a live site: files saved to a disk the host wipes on
 * every deploy, links pointing at localhost, or the example sign-in secret.
 */
const production = schema.superRefine((e, ctx) => {
  if (e.NODE_ENV !== 'production') return;
  const problem = (path: string, message: string) =>
    ctx.addIssue({ code: 'custom', path: [path], message });
  if (!e.BLOB_READ_WRITE_TOKEN) {
    if (S3_SETTINGS.some((key) => e[key])) {
      for (const key of S3_SETTINGS) if (!e[key]) problem(key, 'required for the S3 bucket');
    } else {
      problem('BLOB_READ_WRITE_TOKEN', 'required in production: connect a Vercel Blob store');
    }
  }
  for (const key of ['CORS_ORIGIN', 'PUBLIC_SITE_URL', 'PUBLIC_API_URL'] as const) {
    const value = e[key];
    if (!value) problem(key, 'required in production');
    else if (/localhost|127\.0\.0\.1/.test(value))
      problem(key, 'must be the live address, not localhost');
  }
  if (e.JWT_SECRET.startsWith('change-me')) problem('JWT_SECRET', 'still the example value');
});

export type Env = z.infer<typeof schema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const parsed = production.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

export const env = parseEnv(process.env);

/** Allowed browser origins, from the comma-separated CORS_ORIGIN. */
export const corsOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
