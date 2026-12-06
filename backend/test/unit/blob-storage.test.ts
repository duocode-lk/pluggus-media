import { beforeEach, describe, expect, it, vi } from 'vitest';

const blob = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn() }));
vi.mock('@vercel/blob', () => blob);

const { BlobStorage } = await import('../../src/storage/blob.js');
const { FileLinks } = await import('../../src/storage/links.js');

const KEY = 'cv/0b7c3a52-1f4e-4c1a-9d1e-2b3c4d5e6f70.pdf';
const links = new FileLinks('a'.repeat(48));
const store = new BlobStorage('vercel_blob_rw_sample', links);

beforeEach(() => vi.clearAllMocks());

describe('Vercel Blob storage', () => {
  it('stores files privately, under their own key, with the store token', async () => {
    await store.put(KEY, Buffer.from('%PDF'), 'application/pdf');
    expect(blob.put).toHaveBeenCalledWith(KEY, Buffer.from('%PDF'), {
      access: 'private',
      contentType: 'application/pdf',
      addRandomSuffix: false,
      token: 'vercel_blob_rw_sample',
    });
  });

  it('reads straight from storage, so an erased file is never served from a cache', async () => {
    blob.get.mockResolvedValue({ statusCode: 200, stream: new Response('%PDF').body });
    expect((await store.read(KEY))?.toString()).toBe('%PDF');
    expect(blob.get).toHaveBeenCalledWith(KEY, {
      access: 'private',
      useCache: false,
      token: 'vercel_blob_rw_sample',
    });
    blob.get.mockResolvedValue(null);
    expect(await store.read(KEY)).toBeNull();
  });

  it('deletes files', async () => {
    await store.delete(KEY);
    expect(blob.del).toHaveBeenCalledWith(KEY, { token: 'vercel_blob_rw_sample' });
  });

  it('hands out one-minute API links, never a storage address', async () => {
    const url = await store.signedUrl(KEY, 60);
    expect(url).toMatch(new RegExp(`^/api/files/${KEY}\\?expires=\\d+&sig=[\\w-]+$`));
    const { searchParams } = new URL(url, 'https://api.example');
    const [expires, sig] = [searchParams.get('expires') ?? '', searchParams.get('sig') ?? ''];
    expect(links.verify(KEY, expires, sig)).toBe(true);
    expect(links.verify(KEY, expires, sig, Date.now() + 61_000)).toBe(false);
    expect(links.verify('cv/other.pdf', expires, sig)).toBe(false);
  });

  it('refuses keys that are not ours', async () => {
    await expect(store.put('../secrets.txt', Buffer.from('x'), 'text/plain')).rejects.toThrow(
      /Invalid file key/,
    );
    expect(blob.put).not.toHaveBeenCalled();
  });
});
