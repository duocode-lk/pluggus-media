import { env } from '../config/env.js';
import { BlobStorage } from './blob.js';
import { FileLinks } from './links.js';
import { LocalStorage } from './local.js';
import { S3Storage } from './s3.js';
import type { FileStorage, ServedStorage } from './storage.js';

const links = new FileLinks(env.JWT_SECRET);

/**
 * Where CVs and photos go: Vercel Blob when BLOB_READ_WRITE_TOKEN is set (production on Vercel),
 * an S3-compatible bucket when S3_BUCKET is set, otherwise a local folder (development and tests).
 * Blob and the local folder are served by the API through signed links (servedStorage).
 */
export const servedStorage: ServedStorage | null = env.BLOB_READ_WRITE_TOKEN
  ? new BlobStorage(env.BLOB_READ_WRITE_TOKEN, links)
  : env.S3_BUCKET
    ? null
    : new LocalStorage(env.UPLOAD_DIR, links);

export const storage: FileStorage =
  servedStorage ??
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
