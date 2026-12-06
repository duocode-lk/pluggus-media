import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db.js';
import { toDateKey } from '../../src/lib/dates.js';
import { overlaps } from '../../src/services/clash.js';
import { assignmentEarnings } from '../../src/services/payroll.js';
import { type SeedSummary, runSeed } from '../../src/seed/index.js';

const TODAY = '2026-12-06';
let first: SeedSummary;
let second: SeedSummary;

/** Other test files share this database; start from empty so the counts are the seed's alone. */
async function emptyDatabase() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} CASCADE`);
}

beforeAll(async () => {
  await emptyDatabase();
  first = await runSeed(prisma, { password: 'test-password-123', today: TODAY });
  second = await runSeed(prisma, { password: 'test-password-123', today: TODAY });
}, 120_000);

afterAll(() => prisma.$disconnect());

describe('seed', () => {
  it('creates the required amounts', () => {
    expect(first).toMatchObject({
      staff: 4,
      companies: 8,
      candidates: 60,
      jobs: 15,
      applications: 10,
      requests: 5,
      messages: 5,
    });
    expect(first.attendance).toBeGreaterThan(100);
    expect(first.payLines).toBeGreaterThan(20);
  });

  it('can run again without creating duplicates', () => {
    expect(second).toEqual(first);
  });

  it('covers every job type and duration, with past, current and future shifts', async () => {
    const jobs = await prisma.job.findMany({ select: { type: true, duration: true } });
    expect(new Set(jobs.map((j) => j.type))).toEqual(
      new Set(['PART_TIME', 'PERMANENT', 'PROMOTION', 'EVENT']),
    );
    expect(new Set(jobs.map((j) => j.duration))).toEqual(
      new Set(['ONE_DAY', 'FEW_DAYS', 'ONE_WEEK', 'ONE_MONTH', 'ONGOING']),
    );
    const today = new Date(`${TODAY}T00:00:00Z`);
    expect(await prisma.shift.count({ where: { date: { lt: today } } })).toBeGreaterThan(0);
    expect(await prisma.shift.count({ where: { date: today } })).toBeGreaterThan(0);
    expect(await prisma.shift.count({ where: { date: { gt: today } } })).toBeGreaterThan(0);
  });

  it('spreads candidates over at least 8 districts', async () => {
    const districts = await prisma.candidate.groupBy({ by: ['district'] });
    expect(districts.length).toBeGreaterThanOrEqual(8);
  });

  it('is obviously sample data', async () => {
    const candidates = await prisma.candidate.findMany({ select: { phone: true, email: true } });
    for (const c of candidates) {
      expect(c.phone).toMatch(/^\+947\d555\d{4}$/);
      if (c.email) expect(c.email).toMatch(/@example\.com$/);
    }
    const companies = await prisma.company.findMany({ select: { name: true } });
    for (const c of companies) expect(c.name).toMatch(/^Sample /);
  });

  it('never marks attendance on future shifts, and approves only older days', async () => {
    const rows = await prisma.attendance.findMany({
      include: { shift: { select: { date: true } } },
    });
    for (const r of rows) {
      const date = toDateKey(r.shift.date);
      expect(date <= TODAY).toBe(true);
      if (r.approvedAt) expect(date < '2026-12-05').toBe(true);
    }
    expect(rows.some((r) => r.status === 'NO_SHOW')).toBe(true);
    expect(rows.some((r) => r.status === 'REPLACED')).toBe(true);
    expect(rows.some((r) => r.status === 'LATE')).toBe(true);
  });

  it('does not double-book anyone on overlapping shifts', async () => {
    const assignments = await prisma.assignment.findMany({
      where: { status: { in: ['CONFIRMED', 'COMPLETED'] } },
      include: { job: { include: { shifts: true } }, days: { include: { shift: true } } },
    });
    const byCandidate = new Map<
      string,
      {
        shiftId: string;
        jobId: string;
        jobTitle: string;
        date: string;
        start: string;
        end: string;
      }[]
    >();
    for (const a of assignments) {
      const shifts = a.allDays ? a.job.shifts : a.days.map((d) => d.shift);
      const list = byCandidate.get(a.candidateId) ?? [];
      for (const s of shifts) {
        list.push({
          shiftId: s.id,
          jobId: a.jobId,
          jobTitle: a.job.title,
          date: toDateKey(s.date),
          start: s.start,
          end: s.end,
        });
      }
      byCandidate.set(a.candidateId, list);
    }
    for (const list of byCandidate.values()) {
      list.forEach((a, i) => {
        for (const b of list.slice(i + 1)) {
          if (a.shiftId !== b.shiftId) expect(overlaps(a, b)).toBe(false);
        }
      });
    }
  });

  it('stores pay lines that match the pay rules', async () => {
    const lines = await prisma.payLine.findMany();
    for (const line of lines) {
      const { pay } = await assignmentEarnings(prisma, line.assignmentId);
      expect(Number(line.amount)).toBe(pay.amount);
      expect(Number(line.daysWorked)).toBe(pay.daysWorked);
    }
  });

  it('pays PER_DAY workers days × rate on a completed job', async () => {
    const job = await prisma.job.findUniqueOrThrow({
      where: { slug: 'warehouse-packing-assistant-s07' },
    });
    const lines = await prisma.payLine.findMany({
      where: { assignment: { jobId: job.id } },
      include: { assignment: { include: { attendance: true } } },
    });
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      const full = line.assignment.attendance.filter(
        (a) => a.status === 'PRESENT' || a.status === 'LATE',
      ).length;
      expect(Number(line.daysWorked)).toBeGreaterThanOrEqual(full);
      expect(Number(line.amount)).toBe(Number(line.daysWorked) * 3000);
      expect(line.status).toBe('PAID');
    }
  });

  it('fills in new setting fields on a re-seed but keeps edited values', async () => {
    await prisma.setting.update({
      where: { key: 'contact' },
      data: {
        value: {
          phone: '+94115559999',
          whatsapp: '+94775550100',
          email: 'x@example.com',
          officeHours: '',
          address: '',
        },
      },
    });
    await runSeed(prisma, { password: 'test-password-123', today: TODAY });
    const contact = (await prisma.setting.findUniqueOrThrow({ where: { key: 'contact' } })).value;
    expect(contact).toMatchObject({ phone: '+94115559999', jobsPhone: '+94783379901' });
  }, 120_000);
});
