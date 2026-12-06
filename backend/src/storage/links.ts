import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { FILE_KEY } from './storage.js';

/**
 * Short-lived file links served by the API itself: GET /api/files/<key>?expires=…&sig=…
 * Used for the local folder in development and for Vercel Blob in production.
 */
export class FileLinks {
  private readonly key: Buffer;

  constructor(secret: string) {
    // A key of its own, so a file link can never be confused with a login token.
    this.key = createHash('sha256').update(`pluggus-files:${secret}`).digest();
  }

  private sign(key: string, expires: number) {
    return createHmac('sha256', this.key).update(`${key}:${expires}`).digest('base64url');
  }

  url(key: string, seconds: number, now = Date.now()) {
    if (!FILE_KEY.test(key)) throw new Error(`Invalid file key: ${key}`);
    const expires = Math.floor(now / 1000) + seconds;
    return `/api/files/${key}?expires=${expires}&sig=${this.sign(key, expires)}`;
  }

  /** True when the signature matches and the link has not expired. */
  verify(key: string, expires: string, sig: string, now = Date.now()) {
    const exp = Number(expires);
    if (!FILE_KEY.test(key) || !Number.isInteger(exp) || exp * 1000 < now) return false;
    const expected = Buffer.from(this.sign(key, exp));
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }
}
