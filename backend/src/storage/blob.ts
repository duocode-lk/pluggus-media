import { del, get, put } from '@vercel/blob';
import type { FileLinks } from './links.js';
import { FILE_KEY, type ServedStorage } from './storage.js';

/**
 * Production storage on Vercel: a private Vercel Blob store. Files are never public; staff get a
 * one-minute link to the API, which checks it and passes the file on.
 */
export class BlobStorage implements ServedStorage {
  constructor(
    private readonly token: string,
    readonly links: FileLinks,
  ) {}

  private check(key: string) {
    if (!FILE_KEY.test(key)) throw new Error(`Invalid file key: ${key}`);
    return key;
  }

  async put(key: string, body: Buffer, contentType: string) {
    await put(this.check(key), body, {
      access: 'private',
      contentType,
      addRandomSuffix: false,
      token: this.token,
    });
  }

  async delete(key: string) {
    await del(this.check(key), { token: this.token });
  }

  async read(key: string) {
    // Straight from storage, not a cache: an erased CV must not be served again.
    const file = await get(this.check(key), {
      access: 'private',
      useCache: false,
      token: this.token,
    });
    if (file?.statusCode !== 200) return null;
    return Buffer.from(await new Response(file.stream).arrayBuffer());
  }

  async signedUrl(key: string, seconds: number, now = Date.now()) {
    return this.links.url(this.check(key), seconds, now);
  }
}
