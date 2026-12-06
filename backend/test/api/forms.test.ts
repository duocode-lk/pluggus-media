import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { runSeed } from '../../src/seed/index.js';
import { localStorage } from '../../src/storage/index.js';

const app = createApp();
const UPLOADS = process.env.UPLOAD_DIR ?? '';
const OPEN_JOB = 'customer-service-executive-s02';

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('0000000d49484452000000010000000108060000001f15c489', 'hex'),
]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]);

const apply = (body: Record<string, unknown>) =>
  request(app)
    .post('/api/applications')
    .send({
      jobSlug: OPEN_JOB,
      name: 'Test Applicant',
      phone: '071 555 0901',
      consent: true,
      ...body,
    });

const registration = (over: Record<string, unknown> = {}) => ({
  name: 'Test Promoter',
  dateOfBirth: '1999-05-01',
  phone: '0715550902',
  district: 'Kandy',
  availability: ['WEEKENDS'],
  interests: ['PROMOTIONS'],
  languages: ['SINHALA'],
  heightCm: '165',
  whatsappOptIn: true,
  consent: true,
  ...over,
});

beforeAll(async () => {
  await runSeed(prisma, { password: 'test-password-123' });
  await prisma.candidate.deleteMany({
    where: { phone: { in: ['+94715550901', '+94715550902', '+94715550903'] } },
  });
  await rm(UPLOADS, { recursive: true, force: true });
}, 120_000);
afterAll(async () => {
  await rm(UPLOADS, { recursive: true, force: true });
  await prisma.$disconnect();
});

describe('POST /api/applications', () => {
  it('creates a candidate and an application, recording consent', async () => {
    const res = await apply({
      email: 'Applicant@Example.com',
      message: 'I have retail experience.',
    }).expect(201);
    expect(res.body).toEqual({ ok: true, alreadyApplied: false });
    const c = await prisma.candidate.findUniqueOrThrow({
      where: { phone: '+94715550901' },
      include: { applications: { include: { job: { select: { slug: true } } } } },
    });
    expect(c).toMatchObject({
      isJobSeeker: true,
      email: 'applicant@example.com',
      source: 'WEBSITE',
    });
    expect(c.consentAt).toBeInstanceOf(Date);
    expect(c.applications).toHaveLength(1);
    expect(c.applications[0]).toMatchObject({
      status: 'NEW',
      message: 'I have retail experience.',
    });
    expect(c.applications[0]?.job.slug).toBe(OPEN_JOB);
  });

  it('matches the same person by phone however it is typed, without a second application', async () => {
    const res = await apply({ phone: '+94 71 555 0901', name: 'Different Name' }).expect(200);
    expect(res.body.alreadyApplied).toBe(true);
    expect(await prisma.candidate.count({ where: { phone: '+94715550901' } })).toBe(1);
    const c = await prisma.candidate.findUniqueOrThrow({ where: { phone: '+94715550901' } });
    expect(c.name).toBe('Test Applicant'); // names are left to staff
    expect(await prisma.application.count({ where: { candidateId: c.id } })).toBe(1);
  });

  it('stores a real PDF CV privately and replaces an earlier one', async () => {
    const send = () =>
      request(app)
        .post('/api/applications')
        .field(
          'data',
          JSON.stringify({
            jobSlug: OPEN_JOB,
            name: 'Test Applicant',
            phone: '0715550901',
            consent: true,
          }),
        )
        .attach('cv', PDF, { filename: 'my cv.pdf', contentType: 'application/pdf' })
        .expect(200);
    await send();
    const first = (await prisma.candidate.findUniqueOrThrow({ where: { phone: '+94715550901' } }))
      .cvKey;
    expect(first).toMatch(/^cv\/[0-9a-f-]{36}\.pdf$/);
    expect(existsSync(join(UPLOADS, first ?? ''))).toBe(true);

    await send();
    const second = (await prisma.candidate.findUniqueOrThrow({ where: { phone: '+94715550901' } }))
      .cvKey;
    expect(second).not.toBe(first);
    expect(existsSync(join(UPLOADS, first ?? ''))).toBe(false);
    expect(existsSync(join(UPLOADS, second ?? ''))).toBe(true);
  });

  it('rejects a file that only pretends to be a PDF', async () => {
    const res = await request(app)
      .post('/api/applications')
      .field(
        'data',
        JSON.stringify({
          jobSlug: OPEN_JOB,
          name: 'Test Applicant',
          phone: '0715550901',
          consent: true,
        }),
      )
      .attach('cv', Buffer.from('MZ not really a pdf'), {
        filename: 'cv.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    expect(res.body.error.code).toBe('FILE_INVALID');
    expect(res.body.error.fields.cv).toMatch(/PDF, DOC or DOCX/);
  });

  it('rejects a CV over 5 MB', async () => {
    const big = Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]);
    const res = await request(app)
      .post('/api/applications')
      .field(
        'data',
        JSON.stringify({
          jobSlug: OPEN_JOB,
          name: 'Test Applicant',
          phone: '0715550901',
          consent: true,
        }),
      )
      .attach('cv', big, { filename: 'cv.pdf', contentType: 'application/pdf' })
      .expect(400);
    expect(res.body.error.fields.cv).toMatch(/limit is 5 MB/);
  });

  it('needs consent and a Sri Lankan phone number', async () => {
    const res = await apply({ consent: false, phone: '12345' }).expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['consent', 'phone']);
  });

  it('refuses closed, filled and draft jobs', async () => {
    expect(
      (await apply({ jobSlug: 'app-sign-up-drive-jaffna-s15' }).expect(409)).body.error.code,
    ).toBe('JOB_CLOSED');
    expect(
      (await apply({ jobSlug: 'event-usher-and-registration-staff-s03' }).expect(409)).body.error
        .code,
    ).toBe('JOB_CLOSED');
    expect((await apply({ jobSlug: 'sales-representative-s13' }).expect(404)).body.error.code).toBe(
      'JOB_NOT_FOUND',
    );
  });
});

describe('POST /api/candidates/register', () => {
  it('registers a promoter aged 18 or over', async () => {
    const res = await request(app)
      .post('/api/candidates/register')
      .send(registration())
      .expect(201);
    expect(res.body).toEqual({ ok: true, updated: false });
    const c = await prisma.candidate.findUniqueOrThrow({ where: { phone: '+94715550902' } });
    expect(c).toMatchObject({
      isPromoter: true,
      heightCm: 165,
      whatsappOptIn: true,
      district: 'Kandy',
    });
    expect(c.availability).toEqual(['WEEKENDS']);
  });

  it('refuses anyone under 18', async () => {
    const year = new Date().getFullYear() - 17;
    const res = await request(app)
      .post('/api/candidates/register')
      .send(registration({ phone: '0715550903', dateOfBirth: `${year}-01-01` }))
      .expect(400);
    expect(res.body.error.fields.dateOfBirth).toMatch(/18 or older/);
    expect(await prisma.candidate.count({ where: { phone: '+94715550903' } })).toBe(0);
  });

  it('updates the same person on a second registration and swaps the photo', async () => {
    const send = (photo: Buffer, name: string, over = {}) =>
      request(app)
        .post('/api/candidates/register')
        .field('data', JSON.stringify(registration(over)))
        .attach('photo', photo, { filename: name, contentType: 'image/png' });
    await send(PNG, 'me.png').expect(200);
    const first = (await prisma.candidate.findUniqueOrThrow({ where: { phone: '+94715550902' } }))
      .photoKey;
    expect(first).toMatch(/^photo\/.+\.png$/);

    const res = await send(JPG, 'me.png', { availability: ['WEEKDAYS', 'EVENINGS'] }).expect(200);
    expect(res.body.updated).toBe(true);
    const c = await prisma.candidate.findUniqueOrThrow({ where: { phone: '+94715550902' } });
    expect(c.photoKey).toMatch(/\.jpg$/); // stored as what it really is
    expect(c.availability).toEqual(['WEEKDAYS', 'EVENINGS']);
    expect(existsSync(join(UPLOADS, first ?? ''))).toBe(false);
  });

  it('rejects a CV sent as a photo', async () => {
    const res = await request(app)
      .post('/api/candidates/register')
      .field('data', JSON.stringify(registration()))
      .attach('photo', PDF, { filename: 'photo.jpg', contentType: 'image/jpeg' })
      .expect(400);
    expect(res.body.error.fields.photo).toMatch(/JPG, PNG or WebP/);
  });
});

describe('POST /api/service-requests and /api/messages', () => {
  const requestBody = {
    need: 'PART_TIME_STAFF',
    companyName: 'sample beverages (pvt) ltd',
    contactName: 'Test Contact',
    phone: '0115550199',
    email: 'buyer@example.com',
    roleTitle: 'Sampling promoter',
    positions: '6',
    startDate: '2027-01-10',
    endDate: '2027-01-12',
    district: 'Colombo',
    consent: true,
  };

  it('saves a company request and links a known company', async () => {
    await request(app).post('/api/service-requests').send(requestBody).expect(201);
    const r = await prisma.serviceRequest.findFirstOrThrow({
      where: { contactName: 'Test Contact' },
      include: { company: { select: { name: true } } },
    });
    expect(r).toMatchObject({ phone: '+94115550199', positions: 6, status: 'NEW' });
    expect(r.company?.name).toBe('Sample Beverages (Pvt) Ltd');
  });

  it('needs a job title for staffing requests', async () => {
    const res = await request(app)
      .post('/api/service-requests')
      .send({ ...requestBody, roleTitle: '' })
      .expect(400);
    expect(res.body.error.fields).toHaveProperty('roleTitle');
  });

  it('saves a message, storing a phone number in +94 form', async () => {
    await request(app)
      .post('/api/messages')
      .send({
        name: 'Test Sender',
        contact: '077 555 0198',
        senderType: 'JOB_SEEKER',
        body: 'Do you have jobs in Galle?',
        consent: true,
      })
      .expect(201);
    const m = await prisma.message.findFirstOrThrow({ where: { name: 'Test Sender' } });
    expect(m.contact).toBe('+94775550198');
  });
});

describe('private files', () => {
  it('serves a stored file only with a valid, unexpired signed link', async () => {
    const { photoKey } = await prisma.candidate.findUniqueOrThrow({
      where: { phone: '+94715550902' },
    });
    if (!photoKey || !localStorage) throw new Error('expected a local photo');
    const url = await localStorage.signedUrl(photoKey, 60);

    const ok = await request(app).get(url).expect(200);
    expect(ok.headers['content-type']).toBe('image/jpeg');
    expect(ok.headers['cache-control']).toBe('private, no-store');

    await request(app)
      .get(url.replace(/sig=.{4}/, 'sig=AAAA'))
      .expect(403);
    await request(app).get(`/api/files/${photoKey}`).expect(403);
    const expired = await localStorage.signedUrl(photoKey, 60, Date.now() - 120_000);
    await request(app).get(expired).expect(403);
    await request(app)
      .get('/api/files/photo/..%2F..%2Fpackage.json?expires=9999999999&sig=x')
      .expect(403);
  });
});

describe('sitemap and share pages', () => {
  it('lists public pages and open jobs, not drafts', async () => {
    const res = await request(app).get('/api/sitemap.xml').expect(200);
    expect(res.headers['content-type']).toMatch(/xml/);
    expect(res.text).toContain(`<loc>http://localhost:5173/jobs/${OPEN_JOB}</loc>`);
    expect(res.text).toContain('<loc>http://localhost:5173/privacy</loc>');
    expect(res.text).not.toContain('sales-representative-s13');
  });

  it('gives Facebook the job title and sends people on to the website', async () => {
    const res = await request(app).get(`/api/share/jobs/${OPEN_JOB}`).expect(200);
    expect(res.text).toMatch(
      /<meta property="og:title" content="Customer service executive, [^"]+ \| Pluggus Media">/,
    );
    expect(res.text).toContain(`content="0;url=http://localhost:5173/jobs/${OPEN_JOB}"`);
    expect(res.text).toMatch(/og:url" content="http:\/\/127\.0\.0\.1:\d+\/api\/share\/jobs\//);
  });

  it('escapes job text and hides drafts', async () => {
    await prisma.job.update({ where: { slug: OPEN_JOB }, data: { title: 'Sales <b>"lead"</b>' } });
    const res = await request(app).get(`/api/share/jobs/${OPEN_JOB}`).expect(200);
    expect(res.text).toContain('Sales &lt;b&gt;&quot;lead&quot;&lt;/b&gt;');
    expect(res.text).not.toContain('<b>');
    await request(app).get('/api/share/jobs/sales-representative-s13').expect(404);
  });
});
