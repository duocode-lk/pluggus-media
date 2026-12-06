import { env } from '../config/env.js';
import { LocalStorage } from './local.js';
import { S3Storage } from './s3.js';
import type { FileStorage } from './storage.js';

/** Local folder in development and tests; the S3 bucket when S3_BUCKET is set. */
export const localStorage = env.S3_BUCKET ? null : new LocalStorage(env.UPLOAD_DIR, env.JWT_SECRET);

export const storage: FileStorage =
  localStorage ??
  new S3Storage(env.S3_BUCKET ?? '', {
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  });

/** How long a staff file link works. */
export const FILE_LINK_SECONDS = 60;

export * from './storage.js';
