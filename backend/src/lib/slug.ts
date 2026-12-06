import { randomBytes } from 'node:crypto';

/** "Brand promoter, supermarket sampling" → "brand-promoter-supermarket-sampling". */
export function slugify(text: string, maxLength = 60): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
  return slug || 'job';
}

/** Unique job slug: title plus 6 random characters, e.g. "event-ushers-k3x9ab". */
export function jobSlug(title: string): string {
  const suffix = randomBytes(6)
    .toString('base64url')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase()
    .slice(0, 6)
    .padEnd(6, '0');
  return `${slugify(title)}-${suffix}`;
}
