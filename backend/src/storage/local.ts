import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { FILE_KEY, type FileStorage } from './storage.js';

/** Development storage: files in a local folder, served by GET /api/files/... with a signed link. */
export class LocalStorage implements FileStorage {
  private readonly root: string;
  private readonly key: Buffer;

  constructor(dir: string, secret: string) {
    this.root = resolve(dir);
    // A key of its own, so a file link can never be confused with a login token.
    this.key = createHash('sha256').update(`pluggus-files:${secret}`).digest();
  }

  private path(key: string) {
    if (!FILE_KEY.test(key)) throw new Error(`Invalid file key: ${key}`);
    return join(this.root, key);
  }

  async put(key: string, body: Buffer) {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body, { flag: 'wx' });
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }

  read(key: string) {
    return readFile(this.path(key));
  }

  private sign(key: string, expires: number) {
    return createHmac('sha256', this.key).update(`${key}:${expires}`).digest('base64url');
  }

  async signedUrl(key: string, seconds: number, now = Date.now()) {
    this.path(key);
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
