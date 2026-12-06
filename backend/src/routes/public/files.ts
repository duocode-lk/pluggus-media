import { Router } from 'express';
import { HttpError } from '../../lib/errors.js';
import { CONTENT_TYPES, contentDisposition, servedStorage } from '../../storage/index.js';

/**
 * Serves a stored file for a signed, short-lived link made by signedUrl: the local folder in
 * development, Vercel Blob in production. (An S3 bucket's presigned links bypass the API.)
 */
export const filesRouter = Router();

filesRouter.get('/files/:kind/:name', async (req, res) => {
  const store = servedStorage;
  if (!store) throw new HttpError(404, 'NOT_FOUND', 'Not found');
  const key = `${req.params.kind}/${req.params.name}`;
  const { expires = '', sig = '' } = req.query as Record<string, string>;
  if (!store.links.verify(key, String(expires), String(sig))) {
    throw new HttpError(
      403,
      'LINK_EXPIRED',
      'This file link has expired. Open the file again from the dashboard.',
    );
  }
  const body = await store.read(key);
  if (!body) throw new HttpError(404, 'NOT_FOUND', 'File not found');
  const ext = key.slice(key.lastIndexOf('.') + 1);
  res
    .set({
      'Content-Type': CONTENT_TYPES[ext] ?? 'application/octet-stream',
      'Content-Disposition': contentDisposition(key),
      'Cache-Control': 'private, no-store',
      // The dashboard runs on another origin and shows photos in <img>.
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    })
    .send(body);
});
