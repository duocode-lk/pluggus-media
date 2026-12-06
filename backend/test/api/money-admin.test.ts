import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { addDays, todayKey } from '../../src/lib/dates.js';
import { csvCell } from '../../src/lib/csv.js';
import { runSeed } from '../../src/seed/index.js';

const app = createApp();
const PASSWORD = 'test-password-123';
type Role = 'owner' | 'manager' | 'recruiter' | 'coordinator';
const tokens = {} as Record<Role, string>;
const today = todayKey();

const withToken = (token: () => string) => {
  const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token()}`);
  return {
    get: (url: string) => auth(request(app).get(`/api/admin${url}`)),
    post: (url: string, body: object = {}) =>
      auth(request(app).post(`/api/admin${url}`).send(body)),
    put: (url: string, body: object) => auth(request(app).put(`/api/admin${url}`).send(body)),
    patch: (url: string, body: object) => auth(request(app).patch(`/api/admin${url}`).send(body)),
  };
};
const as = (role: Role) => withToken(() => tokens[role]);
const owner = as('owner');
const manager = as('manager');
const recruiter = as('recruiter');
const coordinator = as('coordinator');
const login = (email: string, password: string) =>
  request(app).post('/api/auth/login').send({ email, password });

const cleanUp = async () => {
  const jobs = await prisma.job.findMany({
    where: { title: { startsWith: 'Money ' } },
    select: { id: true },
  });
  const ids = jobs.map((j) => j.id);
  await prisma.attendance.deleteMany({ where: { shift: { jobId: { in: ids } } } });
  await prisma.job.deleteMany({ where: { id: { in: ids } } });
  await prisma.candidate.deleteMany({ where: { phone: { startsWith: '+9474555960' } } });
  await prisma.staffUser.deleteMany({ where: { email: { endsWith: '@staff-test.example.com' } } });
};

let jobId: string;
let coordinatorId: string;
let shifts: { id: string; date: string }[];
const assignment = {} as Record<'ann' | 'ben', string>;

beforeAll(async () => {
  await runSeed(prisma, { password: PASSWORD });
  await cleanUp();
  for (const role of ['owner', 'manager', 'recruiter', 'coordinator'] as const) {
    tokens[role] = (await login(`${role}@demo.pluggus.lk`, PASSWORD).expect(200)).body.token;
  }
  const staff = (await owner.get('/staff/options').expect(200)).body as {
    id: string;
    role: string;
  }[];
  coordinatorId = staff.find((s) => s.role === 'COORDINATOR')?.id ?? '';

  jobId = (
    await owner
      .post('/jobs', {
        title: 'Money Sampling Job',
        companyId: null,
        ownerId: coordinatorId,
        type: 'PROMOTION',
        description: 'Hand out samples at a supermarket.',
        district: 'Colombo',
        startDate: addDays(today, -2),
        endDate: today,
        workingDays: 'EVERY_DAY',
        shiftStart: '09:00',
        shiftEnd: '17:00',
        peoplePerDay: 2,
        payBasis: 'PER_DAY',
        payRate: 3000,
        clientRate: 4500,
        closingDate: null,
      })
      .expect(201)
  ).body.id;
  shifts = (await owner.get(`/jobs/${jobId}/schedule`).expect(200)).body.shifts;
  let n = 1;
  for (const k of ['ann', 'ben'] as const) {
    const cand = await owner
      .post('/candidates', {
        name: `Money ${k}`,
        phone: `074555960${n++}`,
        district: 'Colombo',
        availability: [],
        isPromoter: true,
        source: 'WALK_IN',
        consent: true,
      })
      .expect(201);
    const add = await owner
      .post(`/jobs/${jobId}/assignments`, {
        candidateIds: [cand.body.id],
        allDays: true,
        status: 'CONFIRMED',
      })
      .expect(201);
    assignment[k] = add.body.created[0].assignmentId;
  }
  // Ann works both past days; Ben comes once and misses the other.
  const mark = (a: string, i: number, status: string) =>
    owner.put('/attendance', { assignmentId: a, shiftId: shifts[i]?.id, status }).expect(200);
  await mark(assignment.ann, 0, 'PRESENT');
  await mark(assignment.ann, 1, 'LATE');
  await mark(assignment.ben, 0, 'PRESENT');
  await mark(assignment.ben, 1, 'NO_SHOW');
  await owner.post(`/jobs/${jobId}/attendance/approve`, { date: shifts[0]?.date }).expect(200);
}, 120_000);
afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

describe('pay & billing', () => {
  it('is for managers and owners only', async () => {
    await recruiter.get(`/jobs/${jobId}/pay`).expect(403);
    await coordinator.get(`/jobs/${jobId}/pay`).expect(403);
    await manager.get(`/jobs/${jobId}/pay`).expect(200);
  });

  it('counts approved days only and bills the client rate', async () => {
    const res = await owner.get(`/jobs/${jobId}/pay`).expect(200);
    const ann = res.body.rows.find(
      (r: { assignmentId: string }) => r.assignmentId === assignment.ann,
    );
    expect(ann).toMatchObject({ days: 1, amount: 3000, waiting: 1, line: { status: 'PENDING' } });
    expect(ann.billing).toMatchObject({ daysWorked: 1, amount: 4500 });
    expect(res.body.totals).toMatchObject({ pay: 6000, billable: 9000, waiting: 2 });
  });

  it('refuses to approve pay while marks wait, then approves, then records payment', async () => {
    const pay = await owner.get(`/jobs/${jobId}/pay`).expect(200);
    const lineId = (k: 'ann' | 'ben') =>
      pay.body.rows.find((r: { assignmentId: string }) => r.assignmentId === assignment[k]).line.id;
    const wait = await owner.post(`/pay-lines/${lineId('ann')}/approve`).expect(409);
    expect(wait.body.error.code).toBe('MARKS_WAITING');
    await owner.post(`/pay-lines/${lineId('ann')}/paid`, { reference: 'X' }).expect(400);
    await owner.post(`/pay-lines/${lineId('ann')}/paid`, { reference: 'BANK-1' }).expect(409);

    await owner.post(`/jobs/${jobId}/attendance/approve`, { date: shifts[1]?.date }).expect(200);
    const after = await owner.get(`/jobs/${jobId}/pay`).expect(200);
    expect(after.body.totals).toMatchObject({ pay: 9000, billable: 13500, waiting: 0 });

    const bulk = await owner.post(`/jobs/${jobId}/pay/approve`).expect(200);
    expect(bulk.body).toEqual({ approved: 2, skipped: 0 });
    await owner
      .post(`/pay-lines/${lineId('ann')}/paid`, { reference: '=HYPERLINK("http://x")' })
      .expect(200);
    const done = await owner.get(`/jobs/${jobId}/pay`).expect(200);
    expect(done.body.totals).toMatchObject({ paid: 6000, approved: 3000, pending: 0 });
    const log = await prisma.activityLog.findFirst({
      where: { entity: 'PayLine', entityId: lineId('ann'), action: 'PAID' },
    });
    expect(log).not.toBeNull();
  });

  it('exports CSV with totals and defuses formulas', async () => {
    const res = await owner.get(`/jobs/${jobId}/pay.csv`).expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('attachment');
    const lines = res.text
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(lines[0]).toContain('Pay (LKR)');
    expect(lines.find((l) => l.startsWith('Money ann'))).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(lines.at(-1)).toMatch(/^Total,.*,9000,/);
  });
});

describe('csv cells', () => {
  it('quotes and defuses', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('-1+2')).toBe("'-1+2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(null)).toBe('');
  });
});

describe('reports', () => {
  const range = `?from=${addDays(today, -30)}&to=${today}`;
  const kinds = [
    'placements',
    'attendance-jobs',
    'attendance-workers',
    'no-shows',
    'pay',
    'billing',
    'jobs',
    'sources',
  ];

  it('builds every report', async () => {
    for (const kind of kinds) {
      const res = await recruiter.get(`/reports/${kind}${range}`).expect(200);
      expect(res.body.columns.length).toBeGreaterThan(1);
      expect(res.body.ownJobsOnly).toBe(false);
    }
  });

  it('counts the test job’s no-show and pay', async () => {
    const noShows = await owner.get(`/reports/no-shows${range}`).expect(200);
    expect(noShows.body.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'Money ben', job: 'Money Sampling Job' }),
      ]),
    );
    const pay = await owner.get(`/reports/pay${range}`).expect(200);
    expect(
      pay.body.rows.find((r: { job: string }) => r.job === 'Money Sampling Job'),
    ).toMatchObject({
      workers: 2,
      days: 3,
      pay: 9000,
      waiting: 0,
    });
    const byJob = await owner.get(`/reports/attendance-jobs${range}`).expect(200);
    expect(
      byJob.body.rows.find((r: { job: string }) => r.job === 'Money Sampling Job'),
    ).toMatchObject({
      marked: 4,
      noShow: 1,
      rate: 75,
    });
  });

  it('limits coordinators to their own jobs', async () => {
    const res = await coordinator.get(`/reports/pay${range}`).expect(200);
    expect(res.body.ownJobsOnly).toBe(true);
    const own = await prisma.job.findMany({
      where: { ownerId: coordinatorId },
      select: { title: true },
    });
    const titles = new Set(own.map((j) => j.title));
    for (const r of res.body.rows) expect(titles.has(r.job)).toBe(true);
    expect(res.body.rows.some((r: { job: string }) => r.job === 'Money Sampling Job')).toBe(true);
  });

  it('exports CSV and checks the range', async () => {
    const csv = await owner.get(`/reports/sources.csv${range}`).expect(200);
    expect(csv.text).toContain('Share of placements (%)');
    await owner.get(`/reports/pay?from=${today}&to=${addDays(today, -1)}`).expect(400);
    await owner.get('/reports/salaries').expect(404);
  });
});

describe('staff users', () => {
  let newId: string;
  let newPassword: string;
  let newToken: string;
  const email = 'nadee@staff-test.example.com';

  it('is owner only', async () => {
    await manager.get('/staff').expect(403);
    await manager.post('/staff', { name: 'X', email, role: 'RECRUITER' }).expect(403);
  });

  it('adds someone with a one-time password they can sign in with', async () => {
    const res = await owner
      .post('/staff', { name: 'Nadee Test', email, role: 'RECRUITER', phone: '0775550199' })
      .expect(201);
    newId = res.body.user.id;
    newPassword = res.body.password;
    expect(newPassword).toMatch(/^[\w]{4}-[\w]{4}-[\w]{4}-[\w]{4}$/);
    expect(res.body.user).not.toHaveProperty('passwordHash');
    expect(res.body.user.phone).toBe('+94775550199');
    newToken = (await login(email, newPassword).expect(200)).body.token;
    const dup = await owner.post('/staff', { name: 'Again', email, role: 'RECRUITER' }).expect(409);
    expect(dup.body.error.fields.email).toBeDefined();
  });

  it('changes role, and switching off ends their session', async () => {
    const them = withToken(() => newToken);
    await them.get('/applications').expect(200);
    await owner
      .patch(`/staff/${newId}`, {
        name: 'Nadee Test',
        role: 'COORDINATOR',
        phone: null,
        active: true,
      })
      .expect(200);
    await them.get('/applications').expect(403);
    await owner
      .patch(`/staff/${newId}`, {
        name: 'Nadee Test',
        role: 'COORDINATOR',
        phone: null,
        active: false,
      })
      .expect(200);
    await them.get('/jobs').expect(401);
    await login(email, newPassword).expect(403);
  });

  it('resets a password, which signs them out', async () => {
    await owner
      .patch(`/staff/${newId}`, {
        name: 'Nadee Test',
        role: 'COORDINATOR',
        phone: null,
        active: true,
      })
      .expect(200);
    newToken = (await login(email, newPassword).expect(200)).body.token;
    const reset = await owner.post(`/staff/${newId}/password`).expect(200);
    await withToken(() => newToken)
      .get('/jobs')
      .expect(401);
    await login(email, newPassword).expect(401);
    newPassword = reset.body.password;
    newToken = (await login(email, newPassword).expect(200)).body.token;
  });

  it('lets people change their own password', async () => {
    const them = withToken(() => newToken);
    const change = (b: object) =>
      request(app).post('/api/auth/password').set('Authorization', `Bearer ${newToken}`).send(b);
    const wrong = await change({
      current: 'nope',
      next: 'a-new-password-1',
      confirm: 'a-new-password-1',
    }).expect(400);
    expect(wrong.body.error.fields.current).toBeDefined();
    await change({
      current: newPassword,
      next: 'a-new-password-1',
      confirm: 'a-new-password-1',
    }).expect(204);
    await them.get('/jobs').expect(401);
    await login(email, 'a-new-password-1').expect(200);
  });

  it('keeps the owner from locking everyone out', async () => {
    const ownerId = (await owner.get('/staff').expect(200)).body.find(
      (s: { email: string }) => s.email === 'owner@demo.pluggus.lk',
    ).id;
    const self = await owner
      .patch(`/staff/${ownerId}`, { name: 'Owner', role: 'OWNER', phone: null, active: false })
      .expect(409);
    expect(self.body.error.code).toBe('SELF');
    const promoted = await owner
      .patch(`/staff/${newId}`, { name: 'Nadee Test', role: 'OWNER', phone: null, active: true })
      .expect(200);
    expect(promoted.body.role).toBe('OWNER');
    await owner
      .patch(`/staff/${newId}`, {
        name: 'Nadee Test',
        role: 'RECRUITER',
        phone: null,
        active: true,
      })
      .expect(200);
    const others = await prisma.staffUser.count({ where: { role: 'OWNER', active: true } });
    expect(others).toBe(1);
  });
});

describe('activity log', () => {
  it('is readable by owners and managers, not recruiters', async () => {
    await recruiter.get('/activity').expect(403);
    const res = await manager.get('/activity?entity=StaffUser').expect(200);
    expect(res.body.total).toBeGreaterThan(0);
    for (const r of res.body.data) expect(r.entity).toBe('StaffUser');
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
    const entities = await manager.get('/activity/entities').expect(200);
    expect(entities.body).toEqual(expect.arrayContaining(['PayLine', 'StaffUser']));
  });
});

describe('settings', () => {
  it('managers read, only the owner changes', async () => {
    const res = await manager.get('/settings').expect(200);
    expect(res.body.payDefaults.PER_DAY).toBeGreaterThan(0);
    await manager.put('/settings/contact', res.body.contact).expect(403);
    await recruiter.get('/settings/pay-defaults').expect(200);
  });

  it('checks values and updates the public site', async () => {
    const { body } = await owner.get('/settings').expect(200);
    const bad = await owner.put('/settings/contact', { ...body.contact, phone: '123' }).expect(400);
    expect(bad.body.error.fields.phone).toBeDefined();
    await owner
      .put('/settings/social', { ...body.social, facebook: 'javascript:alert(1)' })
      .expect(400);
    await owner
      .put('/settings/contact', { ...body.contact, officeHours: 'Mon – Fri, 8 am – 5 pm' })
      .expect(200);
    const pub = await request(app).get('/api/settings/public').expect(200);
    expect(pub.body.contact.officeHours).toBe('Mon – Fri, 8 am – 5 pm');
    await owner.put('/settings/contact', body.contact).expect(200);
    await owner.put('/settings/unknown', {}).expect(404);
  });
});
