import { Router } from 'express';
import { z } from 'zod';
import { requirePermission, staffOf } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { toDateKey } from '../../lib/dates.js';
import { HttpError } from '../../lib/errors.js';
import { optionalEnum, paginate, parseQuery } from '../../lib/http.js';
import {
  anonymiseCandidate,
  candidateData,
  checkPhoneFree,
  deleteFiles,
  mergeCandidates,
  reliabilityFor,
  toAdminCandidate,
} from '../../services/candidates.js';
import {
  CANDIDATE_STATUSES,
  SOURCES,
  anonymiseInput,
  candidateCreate,
  candidateInput,
  mergeInput,
  noteInput,
} from '../../shared/admin.js';
import { AVAILABILITY, DISTRICTS, INTERESTS, LANGUAGES } from '../../shared/constants.js';
import { FILE_LINK_SECONDS, storage } from '../../storage/index.js';
import { audit, found, idOf, num, searchText } from './util.js';

export const candidatesRouter = Router();
const canView = requirePermission('candidates.view');
const canEdit = requirePermission('candidates.edit');

const enumKeys = <T extends object>(o: T) =>
  Object.keys(o) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]];

const listQuery = z.object({
  q: searchText,
  district: optionalEnum(DISTRICTS),
  interest: optionalEnum(enumKeys(INTERESTS)),
  availability: optionalEnum(enumKeys(AVAILABILITY)),
  language: optionalEnum(enumKeys(LANGUAGES)),
  status: optionalEnum(enumKeys(CANDIDATE_STATUSES)),
  source: optionalEnum(enumKeys(SOURCES)),
  kind: optionalEnum(['promoter', 'jobSeeker'] as const),
  minRating: z.coerce.number().int().min(1).max(5).optional().catch(undefined),
  minReliability: z.coerce.number().int().min(0).max(100).optional().catch(undefined),
  sort: z.enum(['newest', 'name', 'rating']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const ORDER: Record<string, Prisma.CandidateOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }],
  name: [{ name: 'asc' }],
  rating: [{ rating: { sort: 'desc', nulls: 'last' } }, { name: 'asc' }],
};

const digits = (q: string) => q.replace(/\D/g, '').replace(/^(94|0)/, '');

candidatesRouter.get('/candidates', canView, async (req, res) => {
  const q = parseQuery(listQuery, req);
  const where: Prisma.CandidateWhereInput = {
    deletedAt: null,
    district: q.district,
    status: q.status,
    source: q.source,
    ...(q.interest && { interests: { has: q.interest } }),
    ...(q.availability && { availability: { has: q.availability } }),
    ...(q.language && { languages: { has: q.language } }),
    ...(q.kind === 'promoter' && { isPromoter: true }),
    ...(q.kind === 'jobSeeker' && { isJobSeeker: true }),
    ...(q.minRating && { rating: { gte: q.minRating } }),
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: 'insensitive' } },
        { email: { contains: q.q, mode: 'insensitive' } },
        ...(digits(q.q).length >= 3 ? [{ phone: { contains: digits(q.q) } }] : []),
      ],
    }),
  };
  const select = {
    id: true,
    name: true,
    phone: true,
    district: true,
    status: true,
    source: true,
    rating: true,
    isPromoter: true,
    isJobSeeker: true,
    interests: true,
    availability: true,
    createdAt: true,
  } satisfies Prisma.CandidateSelect;

  // Reliability comes from attendance, so that filter is applied after loading the matches.
  let total: number;
  let rows: Prisma.CandidateGetPayload<{ select: typeof select }>[];
  let scores: Awaited<ReturnType<typeof reliabilityFor>>;
  if (q.minReliability !== undefined) {
    const all = await prisma.candidate.findMany({ where, select, orderBy: ORDER[q.sort] });
    scores = await reliabilityFor(
      prisma,
      all.map((c) => c.id),
    );
    const kept = all.filter((c) => (scores.get(c.id)?.percent ?? -1) >= (q.minReliability ?? 0));
    total = kept.length;
    rows = kept.slice((q.page - 1) * q.pageSize, q.page * q.pageSize);
  } else {
    [total, rows] = await Promise.all([
      prisma.candidate.count({ where }),
      prisma.candidate.findMany({
        where,
        select,
        orderBy: ORDER[q.sort],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
    ]);
    scores = await reliabilityFor(
      prisma,
      rows.map((c) => c.id),
    );
  }
  const data = rows.map((c) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    reliability: scores.get(c.id)?.percent ?? null,
  }));
  res.json(paginate(data, q.page, q.pageSize, total));
});

/** Short list for search pickers (merge, assign). */
candidatesRouter.get('/candidates/search', canView, async (req, res) => {
  const { q } = parseQuery(z.object({ q: searchText }), req);
  if (!q) return void res.json([]);
  const rows = await prisma.candidate.findMany({
    where: {
      deletedAt: null,
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        ...(digits(q).length >= 3 ? [{ phone: { contains: digits(q) } }] : []),
      ],
    },
    select: { id: true, name: true, phone: true, district: true },
    orderBy: { name: 'asc' },
    take: 10,
  });
  res.json(rows);
});

candidatesRouter.get('/candidates/:id', canView, async (req, res) => {
  const id = idOf(req);
  const c = found(
    await prisma.candidate.findUnique({
      where: { id },
      include: {
        candidateNotes: {
          include: { staffUser: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
        },
        applications: {
          include: { job: { select: { id: true, title: true, status: true } } },
          orderBy: { createdAt: 'desc' },
        },
        assignments: {
          include: {
            job: { select: { id: true, title: true, company: { select: { name: true } } } },
            payLine: true,
            _count: { select: { days: true } },
          },
          orderBy: { offeredAt: 'desc' },
        },
        mergedInto: { select: { id: true, name: true } },
        mergedFrom: { select: { id: true, name: true, phone: true } },
      },
    }),
    'Candidate',
  );
  const attendance = await prisma.attendance.findMany({
    where: { assignment: { candidateId: id } },
    include: {
      shift: {
        select: { date: true, start: true, end: true, job: { select: { id: true, title: true } } },
      },
    },
    orderBy: { shift: { date: 'desc' } },
    take: 200,
  });
  const score = (await reliabilityFor(prisma, [id])).get(id);
  const pay = c.assignments.map((a) => a.payLine).filter((p) => p !== null);
  const sum = (status?: string) =>
    pay.filter((p) => !status || p.status === status).reduce((n, p) => n + Number(p.amount), 0);

  res.json({
    candidate: toAdminCandidate(c),
    mergedInto: c.mergedInto,
    mergedFrom: c.mergedFrom,
    reliability: score ?? { percent: null, marked: 0 },
    earnings: {
      total: sum(),
      paid: sum('PAID'),
      approved: sum('APPROVED'),
      pending: sum('PENDING'),
    },
    notes: c.candidateNotes.map((n) => ({
      id: n.id,
      body: n.body,
      by: n.staffUser.name,
      createdAt: n.createdAt.toISOString(),
    })),
    applications: c.applications.map((a) => ({
      id: a.id,
      status: a.status,
      message: a.message,
      createdAt: a.createdAt.toISOString(),
      job: a.job,
    })),
    assignments: c.assignments.map((a) => ({
      id: a.id,
      status: a.status,
      rate: Number(a.rate),
      allDays: a.allDays,
      days: a._count.days,
      offeredAt: a.offeredAt.toISOString(),
      job: { id: a.job.id, title: a.job.title, client: a.job.company?.name ?? null },
      pay: a.payLine
        ? {
            amount: Number(a.payLine.amount),
            status: a.payLine.status,
            daysWorked: num(a.payLine.daysWorked),
          }
        : null,
    })),
    attendance: attendance.map((a) => ({
      id: a.id,
      date: toDateKey(a.shift.date),
      start: a.shift.start,
      end: a.shift.end,
      job: a.shift.job,
      status: a.status,
      checkIn: a.checkIn,
      checkOut: a.checkOut,
      note: a.note,
      approved: a.approvedAt !== null,
    })),
  });
});

/** Someone met on WhatsApp, at a walk-in or by referral, added by staff with their consent. */
candidatesRouter.post('/candidates', canEdit, async (req, res) => {
  const values = candidateCreate.parse(req.body);
  const data = candidateData(values);
  await checkPhoneFree(prisma, data.phone);
  const c = await prisma.$transaction(async (tx) => {
    const created = await tx.candidate.create({ data: { ...data, consentAt: new Date() } });
    await audit(tx, req, 'Candidate', created.id, 'CREATE', null, created);
    return created;
  });
  res.status(201).json({ id: c.id });
});

candidatesRouter.put('/candidates/:id', canEdit, async (req, res) => {
  const id = idOf(req);
  const data = candidateData(candidateInput.parse(req.body));
  await checkPhoneFree(prisma, data.phone, id);
  await prisma.$transaction(async (tx) => {
    const before = found(
      await tx.candidate.findFirst({ where: { id, deletedAt: null } }),
      'Candidate',
    );
    const after = await tx.candidate.update({ where: { id }, data });
    await audit(tx, req, 'Candidate', id, 'UPDATE', before, after);
  });
  res.json({ id });
});

candidatesRouter.post('/candidates/:id/notes', canEdit, async (req, res) => {
  const id = idOf(req);
  const { body } = noteInput.parse(req.body);
  found(await prisma.candidate.findFirst({ where: { id, deletedAt: null } }), 'Candidate');
  const note = await prisma.$transaction(async (tx) => {
    const n = await tx.candidateNote.create({
      data: { candidateId: id, staffUserId: staffOf(req).id, body },
    });
    await audit(tx, req, 'CandidateNote', n.id, 'CREATE', null, n);
    return n;
  });
  res.status(201).json({
    id: note.id,
    body: note.body,
    by: staffOf(req).name,
    createdAt: note.createdAt.toISOString(),
  });
});

/** A link to the CV or photo that works for one minute. Every look is logged. */
candidatesRouter.get(
  '/candidates/:id/files/:kind',
  requirePermission('files.download'),
  async (req, res) => {
    const id = idOf(req);
    const kind = z.enum(['cv', 'photo']).parse(req.params.kind);
    const c = found(
      await prisma.candidate.findUnique({ where: { id }, select: { cvKey: true, photoKey: true } }),
      'Candidate',
    );
    const fileKey = kind === 'cv' ? c.cvKey : c.photoKey;
    if (!fileKey)
      throw new HttpError(404, 'NOT_FOUND', kind === 'cv' ? 'No CV uploaded' : 'No photo uploaded');
    const link = await storage.signedUrl(fileKey, FILE_LINK_SECONDS);
    await audit(prisma, req, 'Candidate', id, kind === 'cv' ? 'VIEW_CV' : 'VIEW_PHOTO');
    res.set('Cache-Control', 'no-store').json({
      url: link.startsWith('/') ? `${req.protocol}://${req.get('host')}${link}` : link,
      expiresInSeconds: FILE_LINK_SECONDS,
    });
  },
);

/** Merges the duplicate into this candidate (this one is kept). */
candidatesRouter.post('/candidates/:id/merge', canEdit, async (req, res) => {
  const keepId = idOf(req);
  const { duplicateId } = mergeInput.parse(req.body);
  const orphaned = await prisma.$transaction(async (tx) => {
    const result = await mergeCandidates(tx, keepId, duplicateId);
    await audit(tx, req, 'Candidate', keepId, 'MERGE', result.before, {
      kept: keepId,
      merged: duplicateId,
    });
    return result.orphaned;
  });
  await deleteFiles(orphaned);
  res.json({ id: keepId });
});

/** Everything held about a person, as a file (PDPA access request). */
candidatesRouter.get('/candidates/:id/export', canView, async (req, res) => {
  const id = idOf(req);
  const c = found(
    await prisma.candidate.findUnique({
      where: { id },
      include: {
        candidateNotes: { select: { body: true, createdAt: true } },
        applications: {
          select: {
            status: true,
            message: true,
            createdAt: true,
            job: { select: { title: true } },
          },
        },
        assignments: {
          select: {
            status: true,
            rate: true,
            offeredAt: true,
            job: { select: { title: true } },
            attendance: {
              select: {
                status: true,
                checkIn: true,
                checkOut: true,
                shift: { select: { date: true } },
              },
            },
            payLine: { select: { amount: true, status: true, paidAt: true } },
          },
        },
      },
    }),
    'Candidate',
  );
  const { photoKey, cvKey, ...details } = c;
  await audit(prisma, req, 'Candidate', id, 'EXPORT');
  res
    .set('Content-Disposition', `attachment; filename="candidate-${id}.json"`)
    .set('Cache-Control', 'no-store')
    .json({
      exportedAt: new Date().toISOString(),
      note: 'Personal data held by Pluggus Media. The CV and photo, if any, are sent separately on request.',
      candidate: { ...details, hasPhoto: Boolean(photoKey), hasCv: Boolean(cvKey) },
    });
});

/** "Delete my data". Personal details, notes and files are erased; cannot be undone. */
candidatesRouter.post('/candidates/:id/anonymise', canEdit, async (req, res) => {
  const id = idOf(req);
  anonymiseInput.parse(req.body);
  const files = await prisma.$transaction(async (tx) => {
    const keys = await anonymiseCandidate(tx, id);
    await audit(tx, req, 'Candidate', id, 'ANONYMISE');
    return keys;
  });
  await deleteFiles(files);
  res.json({ id });
});
