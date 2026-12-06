import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db.js';
import { addDays, todayKey } from '../../src/lib/dates.js';
import { runSeed } from '../../src/seed/index.js';

const app = createApp();
const PASSWORD = 'test-password-123';
type Role = 'owner' | 'manager' | 'recruiter' | 'coordinator';
const tokens = {} as Record<Role, string>;
const today = todayKey();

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
const manager = as('manager');
const coordinator = as('coordinator');

const job = (title: string, over: Record<string, unknown> = {}) => ({
  title,
  companyId: null,
  ownerId: null,
  type: 'PART_TIME',
  description: 'Hand out samples at a supermarket.',
  district: 'Colombo',
  startDate: today,
  endDate: addDays(today, 2),
  workingDays: 'EVERY_DAY',
  shiftStart: '09:00',
  shiftEnd: '17:00',
  peoplePerDay: 2,
  payBasis: 'PER_DAY',
  payRate: 3000,
  clientRate: 4500,
  closingDate: null,
  ...over,
});
const person = (name: string, phone: string) => ({
  name,
  phone,
  district: 'Colombo',
  availability: [],
  isPromoter: true,
  source: 'WALK_IN',
  consent: true,
});

const cleanUp = async () => {
  const jobs = await prisma.job.findMany({
    where: { title: { startsWith: 'Sched ' } },
    select: { id: true },
  });
  const ids = jobs.map((j) => j.id);
  await prisma.attendance.deleteMany({ where: { shift: { jobId: { in: ids } } } });
  await prisma.job.deleteMany({ where: { id: { in: ids } } });
  await prisma.candidate.deleteMany({ where: { phone: { startsWith: '+9474555950' } } });
};

let jobId: string;
let otherJobId: string;
const c = {} as Record<'ann' | 'ben' | 'cas' | 'dil', string>;
const a = {} as Record<'ann' | 'ben' | 'cas' | 'dil', string>;
let shifts: { id: string; date: string }[];
const shiftId = (i: number) => shifts[i]?.id ?? '';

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
  jobId = (await owner.post('/jobs', job('Sched Main Job')).expect(201)).body.id;
  await owner.post(`/jobs/${jobId}/status`, { status: 'OPEN' }).expect(200);
  otherJobId = (
    await owner
      .post('/jobs', job('Sched Other Job', { shiftStart: '12:00', shiftEnd: '20:00' }))
      .expect(201)
  ).body.id;
  await owner.post(`/jobs/${otherJobId}/status`, { status: 'OPEN' }).expect(200);
  const names = { ann: 'Sched Ann', ben: 'Sched Ben', cas: 'Sched Cas', dil: 'Sched Dil' } as const;
  let n = 1;
  for (const [k, name] of Object.entries(names) as [keyof typeof names, string][]) {
    c[k] = (await owner.post('/candidates', person(name, `074555950${n++}`)).expect(201)).body.id;
  }
}, 120_000);
afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

describe('schedule and assigning', () => {
  it('shows the generated shifts with nobody on them yet', async () => {
    const res = await owner.get(`/jobs/${jobId}/schedule`).expect(200);
    shifts = res.body.shifts;
    expect(shifts.map((s) => s.date)).toEqual([today, addDays(today, 1), addDays(today, 2)]);
    expect(res.body.shifts[0].coverage).toMatchObject({ confirmed: 0, needed: 2, level: 'amber' });
    expect(res.body.rows).toEqual([]);
  });

  it('lets coordinators assign but not recruiters', async () => {
    await as('recruiter').get(`/jobs/${jobId}/assign/candidates`).expect(403);
    await as('recruiter')
      .post(`/jobs/${jobId}/assignments`, { candidateIds: [c.ann], allDays: true })
      .expect(403);
    await coordinator.get(`/jobs/${jobId}/assign/candidates?q=Sched`).expect(200);
  });

  it('warns about overlapping hours on another job', async () => {
    await owner
      .post(`/jobs/${otherJobId}/assignments`, {
        candidateIds: [c.dil],
        allDays: true,
        status: 'CONFIRMED',
      })
      .expect(201);
    const search = await owner.get(`/jobs/${jobId}/assign/candidates?q=Sched%20Dil`).expect(200);
    expect(search.body[0].warnings[0]).toContain('Already working "Sched Other Job" 12:00–20:00');
    const add = await owner
      .post(`/jobs/${jobId}/assignments`, {
        candidateIds: [c.dil],
        allDays: false,
        shiftIds: [shiftId(2)],
      })
      .expect(201);
    expect(add.body.warnings[c.dil]).toHaveLength(1);
    a.dil = add.body.created[0].assignmentId;
  });

  it('adds people to all days or chosen days, and as standby, never twice', async () => {
    const res = await coordinator
      .post(`/jobs/${jobId}/assignments`, {
        candidateIds: [c.ann, c.ben],
        allDays: true,
        status: 'CONFIRMED',
      })
      .expect(201);
    expect(res.body.created).toHaveLength(2);
    [a.ann, a.ben] = res.body.created.map((x: { assignmentId: string }) => x.assignmentId);
    const again = await owner
      .post(`/jobs/${jobId}/assignments`, { candidateIds: [c.ann], allDays: true })
      .expect(201);
    expect(again.body.skipped[0]).toMatchObject({
      candidateId: c.ann,
      reason: 'Already on this job',
    });
    const sb = await owner
      .post(`/jobs/${jobId}/assignments`, {
        candidateIds: [c.cas],
        allDays: true,
        status: 'STANDBY',
      })
      .expect(201);
    a.cas = sb.body.created[0].assignmentId;
    await owner
      .post(`/jobs/${jobId}/assignments`, { candidateIds: [c.cas], allDays: false })
      .expect(400);

    const schedule = await owner.get(`/jobs/${jobId}/schedule`).expect(200);
    expect(schedule.body.shifts[0].coverage).toMatchObject({
      confirmed: 2,
      needed: 2,
      level: 'green',
    });
    const dil = schedule.body.rows.find((r: { assignmentId: string }) => r.assignmentId === a.dil);
    expect(dil.shiftIds).toEqual([shiftId(2)]);
    expect(dil.rate).toBe(3000);
  });

  it('changes one shift by hand', async () => {
    await owner
      .patch(`/shifts/${shiftId(1)}`, { start: '10:00', end: '18:00', peopleNeeded: 3 })
      .expect(200);
    const res = await owner.get(`/jobs/${jobId}/schedule`).expect(200);
    expect(res.body.shifts[1]).toMatchObject({ start: '10:00', peopleNeeded: 3 });
  });
});

describe('attendance', () => {
  it("lists today's people with standby apart, on the job and on the roster", async () => {
    const day = await coordinator.get(`/jobs/${jobId}/attendance`).expect(200);
    expect(day.body.date).toBe(today);
    expect(
      day.body.shift.people.map((p: { candidate: { name: string } }) => p.candidate.name),
    ).toEqual(['Sched Ann', 'Sched Ben']);
    expect(day.body.shift.standby[0].candidate.name).toBe('Sched Cas');
    const roster = await coordinator.get('/roster').expect(200);
    expect(roster.body.shifts.some((s: { job: { id: string } }) => s.job.id === jobId)).toBe(true);
    await as('recruiter').get('/roster').expect(403);
  });

  it('marks attendance with hours from the check times', async () => {
    const res = await coordinator
      .put('/attendance', {
        assignmentId: a.ann,
        shiftId: shiftId(0),
        status: 'LEFT_EARLY',
        checkIn: '09:00',
        checkOut: '13:00',
      })
      .expect(200);
    expect(res.body.hoursWorked).toBe(4);
    await coordinator
      .put('/attendance', {
        assignmentId: a.ann,
        shiftId: shiftId(0),
        status: 'PRESENT',
        checkIn: '09:05',
        checkOut: null,
      })
      .expect(200);
  });

  it('refuses future days, standby people and days someone is not on', async () => {
    const future = await coordinator
      .put('/attendance', { assignmentId: a.ann, shiftId: shiftId(1), status: 'PRESENT' })
      .expect(400);
    expect(future.body.error.code).toBe('FUTURE_SHIFT');
    await coordinator
      .put('/attendance', { assignmentId: a.cas, shiftId: shiftId(0), status: 'PRESENT' })
      .expect(409);
    await coordinator
      .put('/attendance', { assignmentId: a.dil, shiftId: shiftId(0), status: 'PRESENT' })
      .expect(409);
  });

  it('replaces someone for the day from standby', async () => {
    const res = await coordinator
      .post('/attendance/replace', {
        assignmentId: a.ben,
        shiftId: shiftId(0),
        standbyAssignmentId: a.cas,
      })
      .expect(201);
    const day = await coordinator.get(`/jobs/${jobId}/attendance?date=${today}`).expect(200);
    const byName = Object.fromEntries(
      day.body.shift.people.map(
        (p: {
          candidate: { name: string };
          attendance: { status: string } | null;
          assignmentId: string;
        }) => [p.candidate.name, p],
      ),
    );
    expect(byName['Sched Ben'].attendance.status).toBe('REPLACED');
    expect(byName['Sched Cas'].assignmentId).toBe(res.body.assignmentId);
    expect(day.body.shift.standby[0].candidate.name).toBe('Sched Cas');
    await coordinator
      .post('/attendance/replace', {
        assignmentId: a.ann,
        shiftId: shiftId(0),
        standbyAssignmentId: a.cas,
      })
      .expect(409);
    await coordinator
      .put('/attendance', {
        assignmentId: res.body.assignmentId,
        shiftId: shiftId(0),
        status: 'PRESENT',
      })
      .expect(200);
  });

  it('lets managers approve the day, which creates pay lines', async () => {
    await coordinator.post(`/jobs/${jobId}/attendance/approve`, { date: today }).expect(403);
    const res = await manager
      .post(`/jobs/${jobId}/attendance/approve`, { date: today })
      .expect(200);
    expect(res.body.approved).toBe(3);
    const pay = await prisma.payLine.findUniqueOrThrow({ where: { assignmentId: a.ann } });
    expect(Number(pay.amount)).toBe(3000);
    expect(await prisma.payLine.findUnique({ where: { assignmentId: a.ben } })).toBeNull();
    await manager.post(`/jobs/${jobId}/attendance/approve`, { date: today }).expect(409);
  });

  it('keeps approved marks for managers to change, then asks for approval again', async () => {
    const mark = { assignmentId: a.ann, shiftId: shiftId(0), status: 'NO_SHOW' };
    const denied = await coordinator.put('/attendance', mark).expect(403);
    expect(denied.body.error.code).toBe('ALREADY_APPROVED');
    await manager.put('/attendance', mark).expect(200);
    const row = await prisma.attendance.findFirstOrThrow({
      where: { assignmentId: a.ann, shiftId: shiftId(0) },
    });
    expect(row.approvedAt).toBeNull();
    const pay = await prisma.payLine.findUniqueOrThrow({ where: { assignmentId: a.ann } });
    expect(Number(pay.amount)).toBe(0);
  });

  it('protects days with attendance', async () => {
    await owner
      .patch(`/assignments/${a.ann}`, { allDays: false, shiftIds: [shiftId(1)] })
      .expect(409);
    await owner.delete(`/assignments/${a.ann}`).expect(409);
    await owner
      .patch(`/assignments/${a.ann}`, { allDays: false, shiftIds: [shiftId(0), shiftId(1)] })
      .expect(200);
    await owner.patch(`/assignments/${a.dil}`, { status: 'DECLINED' }).expect(200);
    await owner.delete(`/assignments/${a.dil}`).expect(204);
    const res = await owner.get(`/jobs/${jobId}/schedule`).expect(200);
    const ann = res.body.rows.find((r: { assignmentId: string }) => r.assignmentId === a.ann);
    expect(ann.shiftIds).toEqual([shiftId(0), shiftId(1)]);
  });
});

describe('supervisor link', () => {
  let path: string;

  it('gives a one-day link, names only', async () => {
    await as('recruiter').post(`/jobs/${jobId}/supervisor-links`, { date: today }).expect(403);
    const res = await coordinator
      .post(`/jobs/${jobId}/supervisor-links`, { date: today })
      .expect(201);
    path = new URL(res.body.url).pathname;
    expect(path).toMatch(/^\/supervisor\/[\w-]{32}$/);
    const token = path.split('/').pop() ?? '';
    expect(await prisma.supervisorLink.count({ where: { tokenHash: token } })).toBe(0);
    const view = await request(app).get(`/api${path}`).expect(200);
    expect(view.body.job.title).toBe('Sched Main Job');
    expect(view.body.people.map((p: { name: string }) => p.name)).toContain('Sched Ann');
    expect(JSON.stringify(view.body)).not.toContain('+94');
  });

  it('confirms the day once marked', async () => {
    const res = await request(app).post(`/api${path}/confirm`).expect(200);
    expect(res.body.confirmedAt).not.toBeNull();
    const marked = await prisma.attendance.findMany({ where: { shiftId: shiftId(0) } });
    expect(marked.every((m) => m.supervisorConfirmedAt !== null)).toBe(true);
    expect(
      await prisma.activityLog.count({ where: { entity: 'SupervisorLink', action: 'CONFIRM' } }),
    ).toBeGreaterThan(0);
  });

  it('refuses unknown and expired links', async () => {
    await request(app).get('/api/supervisor/not-a-real-token-at-all-xyz').expect(404);
    const token = path.split('/').pop() ?? '';
    const { hashToken } = await import('../../src/services/supervisor-links.js');
    await prisma.supervisorLink.update({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const res = await request(app).get(`/api${path}`).expect(404);
    expect(res.body.error.code).toBe('LINK_INVALID');
  });
});
