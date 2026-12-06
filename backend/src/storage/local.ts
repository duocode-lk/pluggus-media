import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { FileLinks } from './links.js';
import { FILE_KEY, type ServedStorage } from './storage.js';

/** Development storage: files in a local folder, served by GET /api/files/... with a signed link. */
export class LocalStorage implements ServedStorage {
  private readonly root: string;

  constructor(
    dir: string,
    readonly links: FileLinks,
  ) {
    this.root = resolve(dir);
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

  async read(key: string) {
    return readFile(this.path(key)).catch(() => null);
  }

  async signedUrl(key: string, seconds: number, now = Date.now()) {
    return this.links.url(key, seconds, now);
  }
}
