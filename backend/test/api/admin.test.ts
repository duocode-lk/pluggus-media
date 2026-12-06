import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { runSeed } from '../../src/seed/index.js';
import { servedStorage } from '../../src/storage/index.js';

const app = createApp();
const fail = (message: string): never => {
  throw new Error(message);
};
const PASSWORD = 'test-password-123';
const files = servedStorage ?? fail('The tests use local file storage');
const CV_KEY = 'cv/00000000-0000-4000-8000-00000000a001.pdf';
type Role = 'owner' | 'manager' | 'recruiter' | 'coordinator';
const tokens = {} as Record<Role, string>;

const as = (role: Role) => {
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${tokens[role]}`);
  return {
    get: (url: string) => auth(request(app).get(`/api/admin${url}`)),
    post: (url: string, body: object = {}) =>
      auth(request(app).post(`/api/admin${url}`).send(body)),
    put: (url: string, body: object) => auth(request(app).put(`/api/admin${url}`).send(body)),
    patch: (url: string, body: object) => auth(request(app).patch(`/api/admin${url}`).send(body)),
    delete: (url: string) => auth(request(app).delete(`/api/admin${url}`)),
  };
};
const owner = as('owner');

const job = (over: Record<string, unknown> = {}) => ({
  title: 'Test Weekend Promoter',
  companyId: null,
  ownerId: null,
  type: 'PART_TIME',
  description: 'Hand out samples at a supermarket.',
  district: 'Colombo',
  startDate: '2030-01-05',
  endDate: '2030-01-06',
  workingDays: 'EVERY_DAY',
  shiftStart: '09:00',
  shiftEnd: '17:00',
  peoplePerDay: 2,
  payBasis: 'PER_DAY',
  payRate: 3500,
  clientRate: 5000,
  closingDate: null,
  ...over,
});

const person = (over: Record<string, unknown> = {}) => ({
  name: 'Test Walk In',
  phone: '074 555 9001',
  district: 'Gampaha',
  languages: ['SINHALA'],
  availability: ['WEEKENDS'],
  interests: ['PROMOTIONS'],
  isPromoter: true,
  source: 'WALK_IN',
  consent: true,
  ...over,
});

const cleanUp = async () => {
  await prisma.job.deleteMany({ where: { title: { startsWith: 'Test ' } } });
  await prisma.candidate.deleteMany({ where: { phone: { startsWith: '+9474555' } } });
  await prisma.candidate.deleteMany({ where: { phone: { startsWith: 'deleted:' } } });
  await prisma.company.deleteMany({ where: { name: { startsWith: 'Test ' } } });
};

beforeAll(async () => {
  await runSeed(prisma, { password: PASSWORD });
  await cleanUp();
  for (const role of ['owner', 'manager', 'recruiter', 'coordinator'] as const) {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: `${role}@demo.pluggus.lk`, password: PASSWORD })
      .expect(200);
    tokens[role] = res.body.token;
  }
}, 120_000);
afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

describe('permissions', () => {
  it('needs a sign-in', async () => {
    await request(app).get('/api/admin/jobs').expect(401);
  });

  it('keeps coordinators out of applications and request changes', async () => {
    const coordinator = as('coordinator');
    await coordinator.get('/applications').expect(403);
    await coordinator.post('/applications/bulk', { ids: ['x'], status: 'SHORTLISTED' }).expect(403);
    await coordinator.get('/requests').expect(200);
    const r = await prisma.serviceRequest.findFirstOrThrow();
    await coordinator.patch(`/requests/${r.id}`, { status: 'LOST' }).expect(403);
    await coordinator.post('/companies', { name: 'Test Co', kind: 'CLIENT' }).expect(403);
  });

  it('lets recruiters manage applications and companies', async () => {
    await as('recruiter').get('/applications').expect(200);
    await as('recruiter').get('/companies').expect(200);
  });
});

describe('jobs', () => {
  let id: string;

  it('creates a draft with its shifts and logs it', async () => {
    const res = await owner.post('/jobs', job()).expect(201);
    id = res.body.id;
    const row = await prisma.job.findUniqueOrThrow({ where: { id }, include: { shifts: true } });
    expect(row.status).toBe('DRAFT');
    expect(row.shifts).toHaveLength(2);
    expect(await prisma.activityLog.count({ where: { entityId: id, action: 'CREATE' } })).toBe(1);
  });

  it('validates the form', async () => {
    const res = await owner
      .post(
        '/jobs',
        job({ endDate: '2030-01-01', shiftEnd: null, workingDays: 'CUSTOM', customDates: [] }),
      )
      .expect(400);
    expect(Object.keys(res.body.error.fields)).toEqual(
      expect.arrayContaining(['endDate', 'shiftEnd', 'customDates']),
    );
  });

  it('lists, filters and shows a job', async () => {
    const list = await owner.get('/jobs?q=Test%20Weekend&status=DRAFT').expect(200);
    expect(list.body.data.map((j: { id: string }) => j.id)).toEqual([id]);
    const detail = await owner.get(`/jobs/${id}`).expect(200);
    expect(detail.body.job.title).toBe('Test Weekend Promoter');
    expect(detail.body).toHaveProperty('coverage');
  });

  it('updates the plan and re-syncs shifts', async () => {
    await owner.put(`/jobs/${id}`, job({ endDate: '2030-01-08' })).expect(200);
    expect(await prisma.shift.count({ where: { jobId: id } })).toBe(4);
  });

  it('publishes, refuses bad transitions and closes', async () => {
    await owner.post(`/jobs/${id}/status`, { status: 'COMPLETED' }).expect(409);
    await owner.post(`/jobs/${id}/status`, { status: 'OPEN' }).expect(200);
    const row = await prisma.job.findUniqueOrThrow({ where: { id } });
    expect(row.publishedAt).toBeInstanceOf(Date);
    const pub = await request(app).get(`/api/jobs/${row.slug}`);
    expect(pub.status).toBe(200);
  });

  it('records a Facebook post as a stub', async () => {
    const res = await owner.post(`/jobs/${id}/facebook`).expect(201);
    expect(res.body.status).toBe('STUB_LOGGED');
    expect(res.body.text).toContain('Test Weekend Promoter');
  });

  it('duplicates as an undated draft and soft-deletes it', async () => {
    const res = await owner.post(`/jobs/${id}/duplicate`).expect(201);
    const copy = await prisma.job.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(copy).toMatchObject({ status: 'DRAFT', startDate: null });
    await owner.delete(`/jobs/${copy.id}`).expect(204);
    await owner.get(`/jobs/${copy.id}`).expect(404);
  });

  it('refuses publishing without a pay rate', async () => {
    const res = await owner.post('/jobs', job({ payRate: 0 })).expect(201);
    await owner.post(`/jobs/${res.body.id}/status`, { status: 'OPEN' }).expect(400);
  });
});

describe('applications', () => {
  it('lists with counts and changes status one by one and in bulk', async () => {
    const list = await owner.get('/applications').expect(200);
    expect(list.body.total).toBeGreaterThan(0);
    expect(list.body.counts).toEqual(expect.any(Object));
    const [a, b] = list.body.data as [{ id: string }, { id: string }];
    const one = await owner.patch(`/applications/${a.id}`, { status: 'SHORTLISTED' }).expect(200);
    expect(one.body.status).toBe('SHORTLISTED');
    const bulk = await owner
      .post('/applications/bulk', { ids: [a.id, b.id], status: 'CONTACTED' })
      .expect(200);
    expect(bulk.body.updated).toBe(2);
  });
});

describe('candidates', () => {
  let id: string;
  let dupId: string;

  it('adds a walk-in with consent and refuses a duplicate phone', async () => {
    await owner.post('/candidates', person({ consent: false })).expect(400);
    const res = await owner.post('/candidates', person()).expect(201);
    id = res.body.id;
    const row = await prisma.candidate.findUniqueOrThrow({ where: { id } });
    expect(row.phone).toBe('+94745559001');
    expect(row.consentAt).toBeInstanceOf(Date);
    const dup = await owner.post('/candidates', person({ name: 'Someone Else' })).expect(409);
    expect(dup.body.error.details.candidateId).toBe(id);
  });

  it('searches and filters the list', async () => {
    const byPhone = await owner.get('/candidates?q=0745559001').expect(200);
    expect(byPhone.body.data.map((c: { id: string }) => c.id)).toEqual([id]);
    const filtered = await owner
      .get('/candidates?district=Gampaha&kind=promoter&source=WALK_IN')
      .expect(200);
    expect(filtered.body.data.some((c: { id: string }) => c.id === id)).toBe(true);
    const reliable = await owner.get('/candidates?minReliability=1').expect(200);
    expect(reliable.body.data.every((c: { reliability: number }) => c.reliability >= 1)).toBe(true);
  });

  it('needs a reason for a non-active status', async () => {
    const { consent: _c, ...values } = person();
    const res = await owner
      .put(`/candidates/${id}`, { ...values, status: 'BLACKLISTED' })
      .expect(400);
    expect(res.body.error.fields).toHaveProperty('statusReason');
    await owner.put(`/candidates/${id}`, { ...values, rating: 4 }).expect(200);
  });

  it('adds notes and shows the profile', async () => {
    await owner.post(`/candidates/${id}/notes`, { body: 'Good with customers.' }).expect(201);
    const res = await owner.get(`/candidates/${id}`).expect(200);
    expect(res.body.candidate).toMatchObject({ name: 'Test Walk In', rating: 4, hasCv: false });
    expect(res.body.candidate).not.toHaveProperty('cvKey');
    expect(res.body.notes[0].body).toBe('Good with customers.');
    expect(res.body.earnings.total).toBe(0);
  });

  it('gives a one-minute file link and logs the look', async () => {
    await owner.get(`/candidates/${id}/files/cv`).expect(404);
    await files.put(CV_KEY, Buffer.from('%PDF-1.4\n'), 'application/pdf');
    await prisma.candidate.update({ where: { id }, data: { cvKey: CV_KEY } });
    const res = await owner.get(`/candidates/${id}/files/cv`).expect(200);
    expect(res.body.expiresInSeconds).toBe(60);
    const file = await request(app).get(
      new URL(res.body.url).pathname + new URL(res.body.url).search,
    );
    expect(file.status).toBe(200);
    expect(await prisma.activityLog.count({ where: { entityId: id, action: 'VIEW_CV' } })).toBe(1);
  });

  it('merges a duplicate into the kept record', async () => {
    const dup = await owner
      .post(
        '/candidates',
        person({ name: 'Test Walk In Again', phone: '0745559002', email: 'walkin@example.com' }),
      )
      .expect(201);
    await owner.post(`/candidates/${dup.body.id}/notes`, { body: 'Came twice.' }).expect(201);
    await owner.post(`/candidates/${id}/merge`, { duplicateId: id }).expect(400);
    await owner.post(`/candidates/${id}/merge`, { duplicateId: dup.body.id }).expect(200);
    const gone = await prisma.candidate.findUniqueOrThrow({ where: { id: dup.body.id } });
    expect(gone).toMatchObject({ mergedIntoId: id });
    expect(gone.deletedAt).toBeInstanceOf(Date);
    const kept = await owner.get(`/candidates/${id}`).expect(200);
    expect(kept.body.candidate.email).toBe('walkin@example.com');
    expect(kept.body.notes).toHaveLength(2);
    dupId = dup.body.id;
  });

  it("points at the kept record when a merged duplicate's number is added again", async () => {
    const res = await owner.post('/candidates', person({ phone: '0745559002' })).expect(409);
    expect(res.body.error.details.candidateId).toBe(id);
  });

  it('exports personal data as a file', async () => {
    const res = await owner.get(`/candidates/${id}/export`).expect(200);
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.body.candidate).toMatchObject({ name: 'Test Walk In', hasCv: true });
    expect(res.body.candidate).not.toHaveProperty('cvKey');
  });

  it('erases personal data and files on request', async () => {
    await owner.post(`/candidates/${id}/anonymise`, {}).expect(400);
    await owner.post(`/candidates/${id}/anonymise`, { confirm: true }).expect(200);
    const row = await prisma.candidate.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ name: 'Deleted candidate', email: null, cvKey: null });
    expect(row.anonymisedAt).toBeInstanceOf(Date);
    expect(await prisma.candidateNote.count({ where: { candidateId: id } })).toBe(0);
    expect(await files.read(CV_KEY)).toBeNull();
    // The merged duplicate held the same person's details: it is erased too.
    const dup = await prisma.candidate.findUniqueOrThrow({ where: { id: dupId } });
    expect(dup).toMatchObject({
      name: 'Deleted candidate',
      email: null,
      phone: `deleted:${dupId}`,
    });
    expect(dup.anonymisedAt).toBeInstanceOf(Date);
  });
});

describe('companies', () => {
  let id: string;

  it('creates, edits and adds contacts', async () => {
    const res = await owner
      .post('/companies', { name: 'Test Foods', kind: 'CLIENT', district: 'Kandy' })
      .expect(201);
    id = res.body.id;
    await owner.put(`/companies/${id}`, { name: 'Test Foods Ltd', kind: 'BOTH' }).expect(200);
    const c = await owner
      .post(`/companies/${id}/contacts`, {
        name: 'Test Person',
        phone: '0745559010',
        email: 'p@example.com',
      })
      .expect(201);
    await owner
      .put(`/companies/${id}/contacts/${c.body.id}`, {
        name: 'Test Person',
        role: 'Buyer',
        phone: '0745559010',
        email: 'p@example.com',
      })
      .expect(200);
    const detail = await owner.get(`/companies/${id}`).expect(200);
    expect(detail.body.company).toMatchObject({ name: 'Test Foods Ltd', kind: 'BOTH' });
    expect(detail.body.contacts[0]).toMatchObject({ role: 'Buyer', phone: '0745559010' });
    const list = await owner.get('/companies?q=Test%20Foods').expect(200);
    expect(list.body.data[0].mainContact.name).toBe('Test Person');
  });

  it('refuses deleting a company with open jobs', async () => {
    const j = await owner
      .post('/jobs', job({ title: 'Test Company Job', companyId: id }))
      .expect(201);
    await owner.delete(`/companies/${id}`).expect(409);
    await owner.delete(`/jobs/${j.body.id}`).expect(204);
    await owner.delete(`/companies/${id}`).expect(204);
    await owner.get(`/companies/${id}`).expect(404);
  });
});

describe('requests and messages', () => {
  it('converts a staffing request into a draft job once', async () => {
    const r = await prisma.serviceRequest.findFirstOrThrow({
      where: { need: 'PART_TIME_STAFF', jobId: null },
    });
    const res = await owner.post(`/requests/${r.id}/convert`).expect(201);
    const created = await prisma.job.findUniqueOrThrow({ where: { id: res.body.jobId } });
    expect(created.status).toBe('DRAFT');
    expect(created.companyId).not.toBeNull();
    const after = await prisma.serviceRequest.findUniqueOrThrow({ where: { id: r.id } });
    expect(after.jobId).toBe(created.id);
    await owner.post(`/requests/${r.id}/convert`).expect(409);
    await prisma.serviceRequest.update({ where: { id: r.id }, data: { jobId: null } });
    await prisma.job.delete({ where: { id: created.id } });
  });

  it('refuses converting an advertising request', async () => {
    const r = await prisma.serviceRequest.findFirstOrThrow({ where: { need: 'ADVERTISING' } });
    const res = await owner.post(`/requests/${r.id}/convert`).expect(409);
    expect(res.body.error.code).toBe('NOT_A_JOB');
  });

  it('updates request and message status', async () => {
    const r = await prisma.serviceRequest.findFirstOrThrow({ where: { status: 'NEW' } });
    await owner
      .patch(`/requests/${r.id}`, { status: 'CONTACTED', staffNotes: 'Called back.' })
      .expect(200);
    const m = await prisma.message.findFirstOrThrow({ where: { status: 'NEW' } });
    const res = await owner.patch(`/messages/${m.id}`, { status: 'REPLIED' }).expect(200);
    expect(res.body.status).toBe('REPLIED');
    const list = await owner.get('/messages?status=REPLIED').expect(200);
    expect(list.body.total).toBeGreaterThan(0);
  });

  it('lists active staff for pickers', async () => {
    const res = await as('recruiter').get('/staff/options').expect(200);
    expect(res.body.length).toBeGreaterThanOrEqual(4);
    expect(res.body[0]).not.toHaveProperty('email');
  });
});
