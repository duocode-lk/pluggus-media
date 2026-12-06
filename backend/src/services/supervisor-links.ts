import { createHash, randomBytes } from 'node:crypto';
import { addDays, type DateKey } from '../lib/dates.js';

/** Only this hash is stored; the token itself is shown once, in the link. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const newToken = () => randomBytes(24).toString('base64url');

/** A link works until the end of its day in Colombo, plus 12 hours. */
export const linkExpiry = (date: DateKey) =>
  new Date(Date.parse(`${addDays(date, 1)}T00:00:00+05:30`) + 12 * 3_600_000);
