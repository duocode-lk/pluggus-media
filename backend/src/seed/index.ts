import bcrypt from 'bcrypt';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type {
  ApplicationStatus,
  AttendanceStatus,
  Availability,
  Interest,
  Language,
  Source,
} from '../generated/prisma/enums.js';
import {
  type DateKey,
  addDays,
  fromDateKey,
  shiftHours,
  timeToMinutes,
  toDateKey,
  todayKey,
} from '../lib/dates.js';
import { type ShiftSlot, findClashes } from '../services/clash.js';
import { durationOf, syncJobShifts } from '../services/job-shifts.js';
import { recalculatePayLine } from '../services/payroll.js';
import {
  COMPANIES,
  DISTRICT_WEIGHTS,
  EXPERIENCE,
  FIRST_NAMES,
  JOBS,
  LAST_NAMES,
  MESSAGES,
  NOTES,
  REQUESTS,
  SETTINGS,
  STAFF,
  type SeedJob,
  TAMIL_FIRST_NAMES,
  TAMIL_LAST_NAMES,
} from './data.js';
import { type Random, createRandom } from './random.js';

export interface SeedOptions {
  password: string;
  /** Defaults to today in Asia/Colombo. Job dates are placed around it. */
  today?: DateKey;
  log?: (message: string) => void;
}

export interface SeedSummary {
  staff: number;
  companies: number;
  candidates: number;
  jobs: number;
  shifts: number;
  assignments: number;
  attendance: number;
  payLines: number;
  applications: number;
  requests: number;
  messages: number;
}

const CANDIDATE_COUNT = 60;
const DAY_MS = 86_400_000;

interface SeedCandidate {
  id: string;
  name: string;
  district: string;
  availability: Availability[];
  languages: Language[];
  isJobSeeker: boolean;
  active: boolean;
}

/** Fills the database with clearly-sample demo data. Safe to run repeatedly. */
export async function runSeed(prisma: PrismaClient, options: SeedOptions): Promise<SeedSummary> {
  const today = options.today ?? todayKey();
  const log = options.log ?? (() => undefined);
  const rand = createRandom(20261206);
  const now = new Date();
  const daysAgo = (n: number, hourUtc = 4) =>
    new Date(fromDateKey(addDays(today, -n)).getTime() + hourUtc * 3_600_000);

  // 1. Staff — demo logins are reset to SEED_PASSWORD on every run.
  const passwordHash = await bcrypt.hash(options.password, 12);
  const staff: Record<string, string> = {};
  for (const s of STAFF) {
    const data = { name: s.name, role: s.role, phone: s.phone, passwordHash, active: true };
    const row = await prisma.staffUser.upsert({
      where: { email: s.email },
      create: { ...data, email: s.email },
      update: data,
    });
    staff[s.key] = row.id;
  }
  const staffId = (key: string) => staff[key] ?? fail(`unknown staff ${key}`);
  log(`Staff: ${STAFF.map((s) => s.email).join(', ')}`);

  // 2. Settings — only filled in when missing, so edits made in the dashboard survive a re-seed.
  //    Fields added to a setting later are filled in too, keeping the values already there.
  for (const [key, value] of Object.entries(SETTINGS)) {
    const existing = await prisma.setting.findUnique({ where: { key } });
    if (!existing) {
      await prisma.setting.create({ data: { key, value: value as Prisma.InputJsonValue } });
    } else if (isRecord(existing.value) && isRecord(value)) {
      const missing = Object.keys(value).filter((k) => !(k in (existing.value as object)));
      if (missing.length > 0) {
        await prisma.setting.update({
          where: { key },
          data: { value: { ...value, ...existing.value } as Prisma.InputJsonValue },
        });
      }
    }
  }

  // 3. Companies and their contacts.
  const companies: Record<string, string> = {};
  for (const c of COMPANIES) {
    const data = {
      name: c.name,
      kind: c.kind,
      industry: c.industry,
      district: c.district,
      deletedAt: null,
    };
    const existing = await prisma.company.findFirst({
      where: { name: c.name },
      select: { id: true },
    });
    const row = existing
      ? await prisma.company.update({ where: { id: existing.id }, data })
      : await prisma.company.create({ data });
    companies[c.key] = row.id;
    await prisma.companyContact.deleteMany({
      where: { companyId: row.id, email: { in: c.contacts.map((x) => x.email) } },
    });
    await prisma.companyContact.createMany({
      data: c.contacts.map((x) => ({ ...x, companyId: row.id })),
    });
  }

  // 4. Candidates.
  const candidates = await seedCandidates(prisma, rand, today);
  const active = candidates.filter((c) => c.active);
  log(`Candidates: ${candidates.length}`);

  // 5–7. Jobs, shifts, assignments and attendance.
  const busy = new Map<string, ShiftSlot[]>();
  const assignmentIds: string[] = [];
  const jobIds: Record<string, string> = {};
  for (const job of JOBS) {
    const id = await seedJob(prisma, job, {
      today,
      now,
      staffId,
      companyId: (k) => companies[k] ?? fail(k),
      sampleCandidateIds: candidates.map((c) => c.id),
    });
    jobIds[job.slug] = id;
    assignmentIds.push(
      ...(await seedAssignments(prisma, rand, job, id, { today, active, busy, staffId })),
    );
  }
  log(`Jobs: ${JOBS.length}`);

  // 8. Pay lines from approved attendance; older completed jobs are already paid.
  for (const id of assignmentIds) await recalculatePayLine(prisma, id);
  let txn = 1000;
  for (const job of JOBS) {
    const lines = await prisma.payLine.findMany({
      where: { assignment: { jobId: jobIds[job.slug] } },
      select: { id: true },
    });
    for (const line of lines) {
      if (job.status === 'COMPLETED') {
        await prisma.payLine.update({
          where: { id: line.id },
          data: {
            status: 'PAID',
            approvedById: staffId('manager'),
            approvedAt: daysAgo(2),
            paidAt: daysAgo(1),
            reference: `SAMPLE-TXN-${txn++}`,
          },
        });
      } else if (job.slug === 'in-store-tea-sampling-s09') {
        await prisma.payLine.update({
          where: { id: line.id },
          data: { status: 'APPROVED', approvedById: staffId('manager'), approvedAt: daysAgo(1) },
        });
      }
    }
  }

  // 9. Applications from job seekers.
  await seedApplications(prisma, rand, active, jobIds, { staffId, daysAgo });

  // 10. Service requests and messages (matched on their sample contact details).
  await prisma.serviceRequest.deleteMany({
    where: { email: { in: REQUESTS.map((r) => r.email) } },
  });
  for (const r of REQUESTS) {
    await prisma.serviceRequest.create({
      data: {
        companyId: r.company ? companies[r.company] : null,
        companyName: r.companyName,
        contactName: r.contactName,
        phone: r.phone,
        email: r.email,
        need: r.need,
        roleTitle: r.roleTitle ?? null,
        positions: r.positions ?? null,
        startDate: r.start === undefined ? null : fromDateKey(addDays(today, r.start)),
        endDate: r.end === undefined ? null : fromDateKey(addDays(today, r.end)),
        budgetRange: r.budgetRange ?? null,
        district: r.district,
        detail: r.detail,
        status: r.status,
        assignedToId: r.assignee ? staffId(r.assignee) : null,
        consentAt: daysAgo(r.daysAgo),
        createdAt: daysAgo(r.daysAgo),
      },
    });
  }
  await prisma.message.deleteMany({ where: { contact: { in: MESSAGES.map((m) => m.contact) } } });
  await prisma.message.createMany({
    data: MESSAGES.map(({ daysAgo: d, ...m }) => ({
      ...m,
      consentAt: daysAgo(d),
      createdAt: daysAgo(d),
    })),
  });

  // 11. A few staff notes, and the Facebook stub's record for one job.
  await prisma.candidateNote.deleteMany({ where: { body: { in: NOTES } } });
  const worked = await prisma.assignment.findMany({
    where: { id: { in: assignmentIds }, status: 'COMPLETED' },
    select: { candidateId: true },
    distinct: ['candidateId'],
    take: NOTES.length,
  });
  await prisma.candidateNote.createMany({
    data: worked.map((w, i) => ({
      candidateId: w.candidateId,
      staffUserId: staffId(i % 2 ? 'coordinator' : 'recruiter'),
      body: NOTES[i] ?? '',
    })),
  });
  const featured = JOBS[0];
  if (featured) {
    await prisma.facebookPost.create({
      data: {
        jobId: jobIds[featured.slug] ?? fail('featured job'),
        status: 'STUB_LOGGED',
        text: `📢 ${featured.title} — ${featured.district}\nLKR ${featured.payRate.toLocaleString('en-US')} / day\nApply: /jobs/${featured.slug}`,
      },
    });
  }

  const summary: SeedSummary = {
    staff: await prisma.staffUser.count(),
    companies: await prisma.company.count({ where: { deletedAt: null } }),
    candidates: await prisma.candidate.count({ where: { deletedAt: null } }),
    jobs: await prisma.job.count({ where: { deletedAt: null } }),
    shifts: await prisma.shift.count(),
    assignments: await prisma.assignment.count(),
    attendance: await prisma.attendance.count(),
    payLines: await prisma.payLine.count(),
    applications: await prisma.application.count(),
    requests: await prisma.serviceRequest.count(),
    messages: await prisma.message.count(),
  };
  return summary;
}

function fail(what: string): never {
  throw new Error(`Seed data error: ${what}`);
}

// ── Candidates ─────────────────────────────────────────────────────────────

async function seedCandidates(
  prisma: PrismaClient,
  rand: Random,
  today: DateKey,
): Promise<SeedCandidate[]> {
  const out: SeedCandidate[] = [];
  for (let i = 0; i < CANDIDATE_COUNT; i++) {
    // Spread people over the districts, Colombo first, so every run gives the same list.
    const district = rand.weighted(DISTRICT_WEIGHTS);
    const tamil = district === 'Jaffna' || rand.chance(0.1);
    const gender = rand.chance(0.5) ? ('FEMALE' as const) : ('MALE' as const);
    const first = rand.pick((tamil ? TAMIL_FIRST_NAMES : FIRST_NAMES)[gender]);
    const last = rand.pick(tamil ? TAMIL_LAST_NAMES : LAST_NAMES);
    const name = `${first} ${last}`;
    const phone = `+947${rand.pick(['0', '1', '2', '5', '6', '7', '8'])}555${String(1000 + i).slice(-4)}`;

    const languages: Language[] = tamil
      ? [
          'TAMIL',
          ...(rand.chance(0.5) ? (['ENGLISH'] as const) : []),
          ...(rand.chance(0.3) ? (['SINHALA'] as const) : []),
        ]
      : [
          'SINHALA',
          ...(rand.chance(0.6) ? (['ENGLISH'] as const) : []),
          ...(rand.chance(0.1) ? (['TAMIL'] as const) : []),
        ];

    let availability = [
      ...(rand.chance(0.55) ? (['WEEKDAYS'] as const) : []),
      ...(rand.chance(0.85) ? (['WEEKENDS'] as const) : []),
      ...(rand.chance(0.35) ? (['EVENINGS'] as const) : []),
      ...(rand.chance(0.4) ? (['HOLIDAYS'] as const) : []),
    ] as Availability[];
    if (availability.length === 0) availability = ['WEEKENDS'];

    let isPromoter = rand.chance(0.7);
    const isJobSeeker = rand.chance(0.6);
    if (!isPromoter && !isJobSeeker) isPromoter = true;
    const interests: Interest[] = [
      ...(isPromoter ? (['PROMOTIONS'] as const) : []),
      ...(isPromoter && rand.chance(0.6) ? (['EVENTS'] as const) : []),
      ...(isJobSeeker && rand.chance(0.7) ? (['PART_TIME'] as const) : []),
      ...(isJobSeeker && rand.chance(0.5) ? (['PERMANENT'] as const) : []),
    ];
    if (interests.length === 0) interests.push('PART_TIME');

    const age = rand.int(18, 32);
    const dateOfBirth = fromDateKey(addDays(today, -(age * 365 + rand.int(10, 300))));
    const createdAt = new Date(
      fromDateKey(today).getTime() - rand.int(1, 120) * DAY_MS + rand.int(3, 14) * 3_600_000,
    );
    const status = i === 57 ? 'BLACKLISTED' : i >= 58 ? 'INACTIVE' : 'ACTIVE';

    const data = {
      name,
      email: rand.chance(0.7) ? `${first}.${last}${i}@example.com`.toLowerCase() : null,
      dateOfBirth,
      gender,
      district,
      languages,
      availability,
      interests,
      experience: rand.pick(EXPERIENCE),
      heightCm: isPromoter && rand.chance(0.5) ? rand.int(150, 185) : null,
      isJobSeeker,
      isPromoter,
      whatsappOptIn: rand.chance(0.8),
      consentAt: createdAt,
      source: rand.weighted<Source>({
        WEBSITE: 30,
        WHATSAPP: 30,
        FACEBOOK: 20,
        WALK_IN: 5,
        REFERRAL: 10,
        STAFF: 5,
      }),
      status,
      statusReason:
        status === 'BLACKLISTED'
          ? 'Repeated no-shows at client sites (sample)'
          : status === 'INACTIVE'
            ? 'Moved abroad (sample)'
            : null,
      rating: rand.chance(0.5) ? rand.int(3, 5) : null,
      createdAt,
      photoKey: null,
      cvKey: null,
      anonymisedAt: null,
      mergedIntoId: null,
      deletedAt: null,
    } satisfies Prisma.CandidateUncheckedUpdateInput;

    const row = await prisma.candidate.upsert({
      where: { phone },
      create: { ...data, phone },
      update: data,
    });
    out.push({
      id: row.id,
      name,
      district,
      availability,
      languages,
      isJobSeeker,
      active: status === 'ACTIVE',
    });
  }
  return out;
}

// ── Jobs ───────────────────────────────────────────────────────────────────

async function seedJob(
  prisma: PrismaClient,
  job: SeedJob,
  ctx: {
    today: DateKey;
    now: Date;
    staffId: (k: string) => string;
    companyId: (k: string) => string;
    sampleCandidateIds: string[];
  },
): Promise<string> {
  const at = (offset: number | null | undefined) =>
    offset === null || offset === undefined ? null : fromDateKey(addDays(ctx.today, offset));
  const fields = {
    title: job.title,
    companyId: ctx.companyId(job.company),
    type: job.type,
    description: job.description,
    requirements: job.requirements ?? null,
    district: job.district,
    siteAddress: job.siteAddress ?? null,
    startDate: at(job.start),
    endDate: at(job.end),
    workingDays: job.workingDays,
    customDates: (job.customDays ?? []).map((d) => fromDateKey(addDays(ctx.today, d))),
    shiftStart: job.shift?.[0] ?? null,
    shiftEnd: job.shift?.[1] ?? null,
    peoplePerDay: job.peoplePerDay ?? null,
    payBasis: job.payBasis,
    payRate: job.payRate,
    clientRate: job.clientRate ?? null,
    closingDate: at(job.closing),
    status: job.status,
    isFeatured: job.featured ?? false,
    publishedAt: job.status === 'DRAFT' ? null : new Date(ctx.now.getTime() - 25 * DAY_MS),
    createdById: ctx.staffId(job.owner),
    ownerId: ctx.staffId(job.owner),
    deletedAt: null,
  };
  const data = { ...fields, duration: durationOf(fields) };

  return prisma.$transaction(
    async (tx) => {
      const row = await tx.job.upsert({
        where: { slug: job.slug },
        create: { ...data, slug: job.slug },
        update: data,
      });
      // Rebuild the schedule of a seeded job so its dates line up with today. Applications from
      // real people (not sample candidates) are kept.
      await tx.assignment.deleteMany({ where: { jobId: row.id } });
      await tx.application.deleteMany({
        where: { jobId: row.id, candidateId: { in: ctx.sampleCandidateIds } },
      });
      await tx.supervisorLink.deleteMany({ where: { jobId: row.id } });
      await tx.facebookPost.deleteMany({ where: { jobId: row.id } });
      await tx.shift.deleteMany({ where: { jobId: row.id } });
      await syncJobShifts(tx, row.id, null, ctx.today);
      return row.id;
    },
    { timeout: 30_000 },
  );
}

// ── Assignments and attendance ─────────────────────────────────────────────

const plusMinutes = (time: string, minutes: number) => {
  const total = (((timeToMinutes(time) + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};
const quarterHours = (h: number) => Math.round(h * 4) / 4;

async function seedAssignments(
  prisma: PrismaClient,
  rand: Random,
  job: SeedJob,
  jobId: string,
  ctx: {
    today: DateKey;
    active: SeedCandidate[];
    busy: Map<string, ShiftSlot[]>;
    staffId: (k: string) => string;
  },
): Promise<string[]> {
  const shifts = await prisma.shift.findMany({ where: { jobId }, orderBy: { date: 'asc' } });
  if (shifts.length === 0) return [];

  const slots: ShiftSlot[] = shifts.map((s) => ({
    shiftId: s.id,
    jobId,
    jobTitle: job.title,
    date: toDateKey(s.date),
    start: s.start,
    end: s.end,
  }));
  const wantsTamil = job.district === 'Jaffna';
  const local = (c: SeedCandidate) =>
    (job.district === 'Island-wide' || c.district === job.district ? 0 : 1) +
    (wantsTamil && !c.languages.includes('TAMIL') ? 2 : 0);
  const pool = rand.shuffle(ctx.active).sort((a, b) => local(a) - local(b));

  const chosen = new Set<string>();
  const take = (n: number): SeedCandidate[] => {
    const picked: SeedCandidate[] = [];
    for (const c of pool) {
      if (picked.length === n) break;
      if (chosen.has(c.id)) continue;
      if (findClashes(slots, ctx.busy.get(c.id) ?? [], c.availability).length > 0) continue;
      picked.push(c);
      chosen.add(c.id);
      ctx.busy.set(c.id, [...(ctx.busy.get(c.id) ?? []), ...slots]);
    }
    return picked;
  };

  const firstDate = slots[0]?.date ?? ctx.today;
  const isFuture = firstDate > ctx.today;
  const offeredAt = fromDateKey(addDays(firstDate < ctx.today ? firstDate : ctx.today, -4));
  const respondedAt = new Date(offeredAt.getTime() + DAY_MS);
  const confirmedStatus = job.status === 'COMPLETED' ? 'COMPLETED' : 'CONFIRMED';
  const base = { jobId, rate: job.payRate, allDays: true, offeredAt };

  const confirmed = take(job.confirmed ?? job.peoplePerDay ?? 1);
  const standby = take(job.standby ?? 1);
  const pending = isFuture && job.status === 'OPEN' ? take(1) : [];
  const declined = isFuture && job.status === 'OPEN' ? take(1) : [];

  const create = async (
    candidateId: string,
    status: 'CONFIRMED' | 'COMPLETED' | 'STANDBY' | 'OFFERED' | 'DECLINED',
  ) =>
    prisma.assignment.create({
      data: {
        ...base,
        candidateId,
        status,
        respondedAt: status === 'OFFERED' ? null : respondedAt,
      },
    });

  const workers = [];
  for (const c of confirmed)
    workers.push({ candidate: c, assignment: await create(c.id, confirmedStatus) });
  const standbyRows = [];
  for (const c of standby)
    standbyRows.push({ candidate: c, assignment: await create(c.id, 'STANDBY') });
  for (const c of pending) await create(c.id, 'OFFERED');
  for (const c of declined) await create(c.id, 'DECLINED');

  // Attendance: every past shift is marked; shifts up to two days ago are approved.
  const rows: Prisma.AttendanceCreateManyInput[] = [];
  const extraIds: string[] = [];
  const approveBefore = addDays(ctx.today, -1);
  const isClientSite = job.type === 'PROMOTION' || job.type === 'EVENT';
  for (const shift of shifts) {
    const date = toDateKey(shift.date);
    const isToday = date === ctx.today;
    if (date > ctx.today) continue;
    const hours = shiftHours(shift.start, shift.end);
    const approved = date < approveBefore;
    const common = {
      shiftId: shift.id,
      markedById: ctx.staffId('coordinator'),
      approvedById: approved ? ctx.staffId('manager') : null,
      approvedAt: approved ? new Date(shift.date.getTime() + DAY_MS + 6 * 3_600_000) : null,
      supervisorConfirmedAt:
        isClientSite && !isToday && rand.chance(0.7)
          ? new Date(shift.date.getTime() + 13 * 3_600_000)
          : null,
    };

    for (const [index, w] of workers.entries()) {
      if (isToday) {
        // Today: the first two people have checked in; the rest are waiting on the roster.
        if (index < 2)
          rows.push({
            ...common,
            assignmentId: w.assignment.id,
            status: 'PRESENT',
            checkIn: plusMinutes(shift.start, -rand.int(0, 10)),
            approvedById: null,
            approvedAt: null,
          });
        continue;
      }
      let status: AttendanceStatus = rand.weighted({
        PRESENT: 80,
        LATE: 8,
        LEFT_EARLY: 4,
        ABSENT_NOTICE: 3,
        NO_SHOW: 5,
      });
      const sub =
        status === 'NO_SHOW' && rand.chance(0.6)
          ? rand.pick(standbyRows.length ? standbyRows : [null])
          : null;
      if (sub) status = 'REPLACED';

      const lateBy = status === 'LATE' ? rand.int(15, 50) : 0;
      const leftBy = status === 'LEFT_EARLY' ? rand.int(90, 240) : 0;
      const worked = status === 'PRESENT' || status === 'LATE' || status === 'LEFT_EARLY';
      rows.push({
        ...common,
        assignmentId: w.assignment.id,
        status,
        checkIn: worked
          ? plusMinutes(shift.start, status === 'LATE' ? lateBy : -rand.int(0, 10))
          : null,
        checkOut: worked ? plusMinutes(shift.end, -leftBy) : null,
        hoursWorked: worked ? quarterHours(hours - (lateBy + leftBy) / 60) : null,
        note:
          status === 'NO_SHOW'
            ? 'Did not arrive; phone switched off.'
            : status === 'ABSENT_NOTICE'
              ? 'Called the night before: unwell.'
              : status === 'REPLACED' && sub
                ? `No-show; replaced by ${sub.candidate.name} from standby.`
                : status === 'LATE'
                  ? 'Bus delay.'
                  : null,
      });

      if (sub) {
        // The standby person covers this one day through their own one-day assignment.
        const cover = await prisma.assignment.create({
          data: {
            ...base,
            candidateId: sub.candidate.id,
            allDays: false,
            status: confirmedStatus,
            respondedAt: shift.date,
            days: { create: { shiftId: shift.id } },
          },
        });
        extraIds.push(cover.id);
        rows.push({
          ...common,
          assignmentId: cover.id,
          status: 'PRESENT',
          checkIn: plusMinutes(shift.start, rand.int(20, 45)),
          checkOut: shift.end,
          hoursWorked: quarterHours(hours - 0.5),
          note: 'Called in from standby.',
        });
      }
    }
  }
  if (rows.length > 0) await prisma.attendance.createMany({ data: rows });

  return [
    ...workers.map((w) => w.assignment.id),
    ...standbyRows.map((s) => s.assignment.id),
    ...extraIds,
  ];
}

// ── Applications ───────────────────────────────────────────────────────────

async function seedApplications(
  prisma: PrismaClient,
  rand: Random,
  active: SeedCandidate[],
  jobIds: Record<string, string>,
  ctx: { staffId: (k: string) => string; daysAgo: (n: number, hourUtc?: number) => Date },
) {
  const plan: [string, ApplicationStatus, number, string | null][] = [
    [
      'customer-service-executive-s02',
      'NEW',
      0,
      'I have two years of experience at a mobile shop counter.',
    ],
    ['customer-service-executive-s02', 'INTERVIEW', 6, null],
    ['customer-service-executive-s02', 'PLACED', 18, 'Available to start immediately.'],
    ['junior-graphic-designer-s06', 'NEW', 1, 'Portfolio link in my CV.'],
    ['junior-graphic-designer-s06', 'SHORTLISTED', 5, null],
    ['roadshow-promoter-mobile-wallet-s05', 'NEW', 0, 'I can travel for the whole week.'],
    ['roadshow-promoter-mobile-wallet-s05', 'CONTACTED', 3, null],
    ['product-launch-hosts-s08', 'SHORTLISTED', 2, 'I have hosted two launches before.'],
    ['weekend-cashier-fashion-store-s04', 'REJECTED', 15, null],
    ['brand-promoter-supermarket-sampling-s01', 'WITHDRAWN', 9, 'Sorry, I got a full-time job.'],
  ];
  const seekers = rand.shuffle(active.filter((c) => c.isJobSeeker));
  for (const [index, [slug, status, ago, message]] of plan.entries()) {
    const candidate = seekers[index % seekers.length] ?? fail('no job seekers');
    const when = ctx.daysAgo(ago, 3 + index);
    await prisma.application.create({
      data: {
        candidateId: candidate.id,
        jobId: jobIds[slug] ?? fail(slug),
        status,
        message,
        source: rand.pick<Source>(['WEBSITE', 'WEBSITE', 'WHATSAPP', 'FACEBOOK']),
        assignedToId: status === 'NEW' ? null : ctx.staffId('recruiter'),
        consentAt: when,
        createdAt: when,
      },
    });
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
