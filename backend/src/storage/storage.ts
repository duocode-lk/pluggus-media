import type { FileLinks } from './links.js';

/**
 * Private file storage for CVs and photos. Files are never public: staff get a link that
 * expires after a minute (signedUrl). Keys look like "cv/<uuid>.pdf" or "photo/<uuid>.jpg".
 */
export interface FileStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** A link valid for `seconds`: a path under /api (local folder, Vercel Blob) or an S3 URL. */
  signedUrl(key: string, seconds: number): Promise<string>;
}

/** Storage whose files the API serves itself, through a signed GET /api/files/... link. */
export interface ServedStorage extends FileStorage {
  /** The file's bytes, or null if there is no such file. */
  read(key: string): Promise<Buffer | null>;
  readonly links: FileLinks;
}

export const FILE_KEY =
  /^(cv|photo)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|doc|docx|jpg|png|webp)$/;

export const CONTENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/** CVs download as a file; photos show in the page. */
export const contentDisposition = (key: string) => {
  const ext = key.slice(key.lastIndexOf('.') + 1);
  return key.startsWith('cv/') ? `attachment; filename="cv.${ext}"` : 'inline';
};
