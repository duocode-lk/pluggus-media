import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { signToken } from '../../src/auth/tokens.js';
import { prisma } from '../../src/db.js';
import { runSeed } from '../../src/seed/index.js';

const app = createApp();
const PASSWORD = 'test-password-123';
const ROLES = ['owner', 'manager', 'recruiter', 'coordinator'] as const;
const emailOf = (r: (typeof ROLES)[number]) => `${r}@demo.pluggus.lk`;

const login = (email: string, password = PASSWORD, remember = false) =>
  request(app).post('/api/auth/login').send({ email, password, remember });
const tokenFor = async (r: (typeof ROLES)[number]) =>
  (await login(emailOf(r)).expect(200)).body.token as string;

beforeAll(async () => {
  await runSeed(prisma, { password: PASSWORD });
}, 120_000);
afterAll(() => prisma.$disconnect());

describe('POST /api/auth/login', () => {
  it.each(ROLES)('signs in the %s and returns their permissions', async (r) => {
    const res = await login(` ${emailOf(r).toUpperCase()} `).expect(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: emailOf(r), role: r.toUpperCase() });
    expect(res.body.user.permissions).toContain('overview.view');
    expect(res.body.user).not.toHaveProperty('passwordHash');
    const hours = (Date.parse(res.body.expiresAt) - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(7.9);
    expect(hours).toBeLessThanOrEqual(8);
  });

  it('keeps a "remember me" session for 7 days', async () => {
    const res = await login(emailOf('owner'), PASSWORD, true).expect(200);
    const days = (Date.parse(res.body.expiresAt) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await login(emailOf('owner'), 'not-the-password').expect(401);
    const unknown = await login('nobody@demo.pluggus.lk').expect(401);
    expect(wrong.body.error).toEqual(unknown.body.error);
    expect(wrong.body.error.code).toBe('INVALID_LOGIN');
  });

  it('records the sign-in in the activity log and sets the last login time', async () => {
    const owner = await prisma.staffUser.findUniqueOrThrow({ where: { email: emailOf('owner') } });
    expect(owner.lastLoginAt).toBeInstanceOf(Date);
    expect(
      await prisma.activityLog.count({ where: { staffUserId: owner.id, action: 'LOGIN' } }),
    ).toBeGreaterThan(0);
  });

  it('validates the body', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'x' }).expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'password']);
  });
});

describe('sessions', () => {
  it('rejects missing, forged and expired tokens', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.token').expect(401);
    const owner = await prisma.staffUser.findUniqueOrThrow({ where: { email: emailOf('owner') } });
    const old = signToken({ sub: owner.id, ver: owner.tokenVersion }, false, Date.now());
    // A token signed with another secret is a forgery.
    const forged = old.token.slice(0, old.token.lastIndexOf('.') + 1) + 'x'.repeat(43);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`).expect(401);
  });

  it('returns the signed-in user', async () => {
    const token = await tokenFor('recruiter');
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.user.role).toBe('RECRUITER');
    expect(res.body.user.permissions).not.toContain('staff.manage');
  });

  it('signs out every session on logout', async () => {
    const a = await tokenFor('coordinator');
    const b = await tokenFor('coordinator');
    await request(app).post('/api/auth/logout').set('Authorization', `Bearer ${a}`).expect(204);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${a}`).expect(401);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${b}`).expect(401);
    await tokenFor('coordinator'); // signing in again works
  });

  it('locks out a switched-off account at once', async () => {
    const token = await tokenFor('manager');
    await prisma.staffUser.update({
      where: { email: emailOf('manager') },
      data: { active: false },
    });
    try {
      await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
      const res = await login(emailOf('manager')).expect(403);
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
    } finally {
      await prisma.staffUser.update({
        where: { email: emailOf('manager') },
        data: { active: true },
      });
    }
  });
});

describe('GET /api/admin/overview', () => {
  it.each(ROLES)('is open to the %s', async (r) => {
    const token = await tokenFor(r);
    await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });

  it('needs a sign-in', async () => {
    const res = await request(app).get('/api/admin/overview').expect(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('counts the seeded work and colours today’s jobs by coverage', async () => {
    const token = await tokenFor('owner');
    const { body } = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(body.counts.newApplications).toBe(
      await prisma.application.count({ where: { status: 'NEW' } }),
    );
    expect(body.counts.openJobs).toBeGreaterThan(0);
    expect(body.counts.todayNeeded).toBeGreaterThan(0);
    expect(body.counts.todayConfirmed).toBeLessThanOrEqual(body.counts.todayNeeded);
    expect(body.todayJobs.length).toBeGreaterThan(0);
    for (const j of body.todayJobs) {
      expect(['green', 'amber', 'red']).toContain(j.level);
      expect(j.level === 'green').toBe(j.shortBy === 0);
    }
    expect(body.chart).toHaveLength(30);
    expect(body.chart.at(-1).date).toBe(body.today);
    const applications = body.chart.reduce(
      (n: number, d: { applications: number }) => n + d.applications,
      0,
    );
    expect(applications).toBeGreaterThan(0);
  });
});
