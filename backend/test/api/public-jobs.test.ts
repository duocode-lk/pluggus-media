import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { runSeed } from '../../src/seed/index.js';

const app = createApp();
type Job = {
  slug: string;
  type: string;
  district: string;
  duration: string;
  closingDate: string | null;
  [k: string]: unknown;
};
const list = async (query = '') =>
  (await request(app).get(`/api/jobs${query}`).expect(200)).body as {
    data: Job[];
    total: number;
    page: number;
    pageSize: number;
  };

beforeAll(async () => {
  await runSeed(prisma, { password: 'test-password-123' });
}, 120_000);
afterAll(() => prisma.$disconnect());

describe('GET /api/jobs', () => {
  it('lists only open jobs that are still taking applications', async () => {
    const body = await list('?pageSize=24');
    const slugs = body.data.map((j) => j.slug);
    expect(body.total).toBe(body.data.length);
    expect(slugs).toContain('customer-service-executive-s02');
    expect(slugs).not.toContain('sales-representative-s13'); // draft
    expect(slugs).not.toContain('event-usher-and-registration-staff-s03'); // filled
    expect(slugs).not.toContain('warehouse-packing-assistant-s07'); // completed
    expect(slugs).not.toContain('app-sign-up-drive-jaffna-s15'); // closed
  });

  it('never exposes internal fields', async () => {
    const [job] = (await list()).data;
    expect(job).toBeDefined();
    for (const field of [
      'id',
      'clientRate',
      'ownerId',
      'createdById',
      'siteAddress',
      'company',
      'deletedAt',
    ]) {
      expect(job).not.toHaveProperty(field);
    }
    expect(job).toHaveProperty('companyLabel');
    expect(job).toHaveProperty('acceptingApplications', true);
  });

  it('filters by type, duration and pay basis', async () => {
    for (const j of (await list('?type=PERMANENT')).data) expect(j.type).toBe('PERMANENT');
    for (const j of (await list('?duration=ONE_MONTH')).data) expect(j.duration).toBe('ONE_MONTH');
    expect((await list('?payBasis=PER_HOUR')).data.map((j) => j.payBasis)).toEqual(
      expect.arrayContaining(['PER_HOUR']),
    );
  });

  it('includes island-wide jobs when filtering by a district', async () => {
    const districts = new Set((await list('?district=Colombo')).data.map((j) => j.district));
    expect(districts).toEqual(new Set(['Colombo', 'Island-wide']));
  });

  it('searches titles, descriptions and industries, ignoring case', async () => {
    expect((await list('?q=WEEKEND')).data.map((j) => j.slug)).toContain(
      'weekend-cashier-fashion-store-s04',
    );
    expect((await list('?q=fintech')).data.map((j) => j.slug)).toContain(
      'roadshow-promoter-mobile-wallet-s05',
    );
    expect((await list('?q=zzzz-nothing')).total).toBe(0);
  });

  it('paginates', async () => {
    const all = await list('?pageSize=24');
    const p1 = await list('?pageSize=3&page=1');
    const p2 = await list('?pageSize=3&page=2');
    expect(p1.data).toHaveLength(3);
    expect(p1.total).toBe(all.total);
    expect(p2.data.map((j) => j.slug)).not.toContain(p1.data[0]?.slug);
  });

  it('sorts by closing date, jobs without one last', async () => {
    const dates = (await list('?sort=closing&pageSize=24')).data.map((j) => j.closingDate);
    const withDate = dates.filter((d): d is string => d !== null);
    expect(withDate).toEqual([...withDate].sort());
    expect(dates.indexOf(null)).toBeGreaterThanOrEqual(withDate.length);
  });

  it('rejects bad filters with field errors', async () => {
    const res = await request(app).get('/api/jobs?type=FULL_TIME&pageSize=500').expect(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['pageSize', 'type']);
  });
});

describe('GET /api/jobs/:slug', () => {
  it('returns the job with description and related jobs', async () => {
    const res = await request(app)
      .get('/api/jobs/brand-promoter-supermarket-sampling-s01')
      .expect(200);
    expect(res.body.job).toMatchObject({
      title: 'Brand promoter, supermarket sampling',
      payRate: 3500,
    });
    expect(res.body.job.description).toBeTruthy();
    expect(res.body.job).not.toHaveProperty('clientRate');
    expect(res.body.related.length).toBeGreaterThan(0);
    expect(res.body.related.map((j: Job) => j.slug)).not.toContain(
      'brand-promoter-supermarket-sampling-s01',
    );
  });

  it('still shows closed jobs, without taking applications', async () => {
    const res = await request(app).get('/api/jobs/app-sign-up-drive-jaffna-s15').expect(200);
    expect(res.body.job.acceptingApplications).toBe(false);
  });

  it('hides drafts and unknown jobs', async () => {
    await request(app).get('/api/jobs/sales-representative-s13').expect(404);
    await request(app).get('/api/jobs/no-such-job').expect(404);
  });
});

describe('GET /api/meta and /api/settings/public', () => {
  it('lists the 25 districts plus island-wide', async () => {
    const res = await request(app).get('/api/meta').expect(200);
    expect(res.body.districts).toHaveLength(26);
    expect(res.body.districts).toContain('Island-wide');
  });

  it('returns contact details but never internal settings', async () => {
    const res = await request(app).get('/api/settings/public').expect(200);
    expect(res.body.contact.whatsapp).toMatch(/^\+94/);
    expect(res.body.contact.jobsPhone).toBe('+94783379901');
    expect(res.body.privacyNotice.text).toContain('Personal Data Protection Act');
    expect(res.body).not.toHaveProperty('payDefaults');
    expect(res.body).not.toHaveProperty('facebookPage');
  });
});
