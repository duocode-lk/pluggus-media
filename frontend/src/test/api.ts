import { vi } from 'vitest';
import type { PublicJob, PublicJobDetail, PublicSettings } from '../lib/types';

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * Stubs fetch with answers keyed by API path (without /api and the query string), optionally
 * with the method first ("POST /admin/jobs"). Unknown paths answer 404. Returns the mock so
 * tests can inspect the calls.
 */
export function mockApi(routes: Record<string, unknown | (() => Response)>) {
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://test');
    const path = url.pathname.replace(/^\/api/, '');
    const hit = routes[`${init?.method ?? 'GET'} ${path}`] ?? routes[path];
    if (hit === undefined) return json({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    return typeof hit === 'function' ? (hit as () => Response)() : json(hit);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

export const sampleJob = (over: Partial<PublicJobDetail> = {}): PublicJobDetail => ({
  slug: 'sampling-promoter-colombo-s01',
  title: 'Sampling Promoter',
  type: 'PROMOTION',
  district: 'Colombo',
  duration: 'FEW_DAYS',
  payBasis: 'PER_DAY',
  payRate: 3500,
  startDate: '2026-12-12',
  endDate: '2026-12-13',
  workingDays: 'EVERY_DAY',
  customDates: [],
  shiftStart: '10:00',
  shiftEnd: '18:00',
  closingDate: '2026-12-10',
  isFeatured: true,
  publishedAt: '2026-12-01T00:00:00.000Z',
  companyLabel: 'Food and beverages',
  acceptingApplications: true,
  description: 'Offer samples to shoppers.\n\nWear the brand T-shirt.',
  requirements: 'Friendly and on time.',
  ...over,
});

export const sampleSettings = (over: Partial<PublicSettings> = {}): PublicSettings => ({
  contact: {
    phone: '+94775550000',
    jobsPhone: '+94783379901',
    whatsapp: '+94775550000',
    email: 'hello@example.lk',
    officeHours: 'Mon–Fri 9–5',
    address: 'Colombo',
  },
  social: {},
  privacyNotice: { updated: '1 December 2026', text: '## What we collect\n\nYour name.' },
  ...over,
});

export const asListJob = (job: PublicJobDetail): PublicJob => {
  const { description: _d, requirements: _r, ...rest } = job;
  return rest;
};
