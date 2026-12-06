import { describe, expect, it } from 'vitest';
import { safeNext } from '../admin/useAuth';

describe('safeNext', () => {
  it('only returns to dashboard pages', () => {
    expect(safeNext('/admin/jobs?x=1')).toBe('/admin/jobs?x=1');
    expect(safeNext('https://evil.example')).toBe('/admin');
    expect(safeNext('//evil.example/admin')).toBe('/admin');
    expect(safeNext('/jobs')).toBe('/admin');
    expect(safeNext(null)).toBe('/admin');
  });
});
