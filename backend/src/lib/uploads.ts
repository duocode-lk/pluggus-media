import { randomUUID } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { fileTypeFromBuffer } from 'file-type';
import multer from 'multer';
import { UPLOADS, type UploadKind } from '../shared/constants.js';
import { HttpError } from './errors.js';

const MAX_BYTES = Math.max(...Object.values(UPLOADS).map((u) => u.maxBytes));

/** What the file really is (from its first bytes), mapped to the extension we store it under. */
const DETECTED: Record<UploadKind, Record<string, string>> = {
  cv: {
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    // Old Word files are "compound file" containers.
    'application/x-cfb': 'doc',
  },
  photo: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' },
};

const tooBig = (kind: UploadKind) =>
  `That file is too large; the limit is ${UPLOADS[kind].maxBytes / 1024 / 1024} MB`;

/**
 * Accepts a public form as JSON, or as multipart with the fields in a JSON "data" part and up to
 * one file per named kind. Afterwards req.body holds the fields and req.files the files.
 */
export function formUpload(...kinds: UploadKind[]): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_BYTES,
      files: kinds.length,
      fields: 1,
      fieldSize: 100_000,
      parts: kinds.length + 1,
    },
  }).fields(kinds.map((name) => ({ name, maxCount: 1 })));

  return (req, res, next) => {
    if (!req.is('multipart/form-data')) return next();
    upload(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        const kind = (err.field ?? kinds[0]) as UploadKind;
        if (err.code === 'LIMIT_FILE_SIZE' && kinds.includes(kind)) {
          return next(new HttpError(400, 'FILE_TOO_LARGE', tooBig(kind), { [kind]: tooBig(kind) }));
        }
        return next(new HttpError(400, 'BAD_REQUEST', 'The form could not be read'));
      }
      if (err) return next(err);
      try {
        const raw = (req.body as Record<string, unknown> | undefined)?.data;
        req.body = typeof raw === 'string' ? JSON.parse(raw) : {};
      } catch {
        return next(new HttpError(400, 'BAD_REQUEST', 'The form could not be read'));
      }
      next();
    });
  };
}

export interface CheckedFile {
  key: string;
  body: Buffer;
  contentType: string;
}

/**
 * The uploaded file of this kind, checked by its content (not its name or the browser's type),
 * with a fresh random storage key. Null when none was sent.
 */
export async function checkedFile(req: Request, kind: UploadKind): Promise<CheckedFile | null> {
  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  const file = files?.[kind]?.[0];
  if (!file) return null;
  const rule = UPLOADS[kind];
  if (file.size > rule.maxBytes)
    throw new HttpError(400, 'FILE_TOO_LARGE', tooBig(kind), { [kind]: tooBig(kind) });
  const type = await fileTypeFromBuffer(file.buffer);
  const ext = type && DETECTED[kind][type.mime];
  if (!ext) {
    const message = `Choose a ${rule.label.replace(/, up to.*$/, '')} file`;
    throw new HttpError(400, 'FILE_INVALID', message, { [kind]: message });
  }
  const contentType = ext === 'doc' ? 'application/msword' : (type.mime as string);
  return { key: `${kind}/${randomUUID()}.${ext}`, body: file.buffer, contentType };
}
