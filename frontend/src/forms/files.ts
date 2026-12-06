import { UPLOADS, type UploadKind } from '../shared/constants';

/** Checks a chosen file against the upload limits. Returns a message, or null when fine. */
export function checkFile(kind: UploadKind, file: File | null | undefined): string | null {
  if (!file) return null;
  const rule = UPLOADS[kind];
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  if (!(rule.extensions as readonly string[]).includes(ext))
    return `Choose a ${rule.label.split(',')[0]?.replace(' up to', '')} file`;
  if (file.size > rule.maxBytes)
    return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is ${rule.maxBytes / 1024 / 1024} MB`;
  if (file.size === 0) return 'That file is empty';
  return null;
}
