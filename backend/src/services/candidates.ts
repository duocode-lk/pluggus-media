import type { Candidate, Prisma } from '../generated/prisma/client.js';
import { fromDateKey, toDateKey, todayKey } from '../lib/dates.js';
import { HttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { ageOn } from '../shared/age.js';
import type { CandidateValues } from '../shared/admin.js';
import { normalisePhone } from '../shared/phone.js';
import { storage } from '../storage/index.js';
import type { Db } from './db-types.js';
import { reliability } from './reliability.js';

/** Form values → database fields. */
export function candidateData(v: CandidateValues) {
  return {
    name: v.name,
    phone: normalisePhone(v.phone) ?? v.phone,
    email: v.email,
    dateOfBirth: v.dateOfBirth ? fromDateKey(v.dateOfBirth) : null,
    gender: v.gender,
    district: v.district,
    address: v.address,
    nicLast4: v.nicLast4?.toUpperCase() ?? null,
    languages: v.languages,
    availability: v.availability,
    interests: v.interests,
    experience: v.experience,
    heightCm: v.heightCm,
    isJobSeeker: v.isJobSeeker,
    isPromoter: v.isPromoter,
    whatsappOptIn: v.whatsappOptIn,
    source: v.source,
    status: v.status,
    statusReason: v.status === 'ACTIVE' ? null : v.statusReason,
    rating: v.rating,
  } satisfies Prisma.CandidateUncheckedUpdateInput;
}

/** 409 with the other record's id when the phone number already belongs to someone else. */
export async function checkPhoneFree(db: Db, phone: string, exceptId?: string) {
  let other = await db.candidate.findUnique({
    where: { phone },
    select: { id: true, name: true, mergedIntoId: true },
  });
  // A merged duplicate keeps its number: point at the record it was merged into.
  for (let hops = 0; other?.mergedIntoId && hops < 5; hops++) {
    other = await db.candidate.findUnique({
      where: { id: other.mergedIntoId },
      select: { id: true, name: true, mergedIntoId: true },
    });
  }
  if (other && other.id !== exceptId) {
    throw new HttpError(
      409,
      'PHONE_TAKEN',
      `${other.name} already has this number. Open their profile, or merge the two records.`,
      { phone: 'Another candidate has this number' },
      { candidateId: other.id },
    );
  }
}

const key = (d: Date | null) => (d ? toDateKey(d) : null);

/** A candidate's details for the dashboard. Files are reported as present, never as URLs. */
export function toAdminCandidate(c: Candidate, today = todayKey()) {
  const { photoKey, cvKey, ...rest } = c;
  const dob = key(c.dateOfBirth);
  return {
    ...rest,
    dateOfBirth: dob,
    age: dob ? ageOn(dob, today) : null,
    hasPhoto: Boolean(photoKey),
    hasCv: Boolean(cvKey),
    consentAt: c.consentAt.toISOString(),
    anonymisedAt: c.anonymisedAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    deletedAt: c.deletedAt?.toISOString() ?? null,
  };
}

/** Reliability for many candidates at once, from their marked attendance. */
export async function reliabilityFor(db: Db, ids: string[]) {
  const rows = await db.attendance.findMany({
    where: { assignment: { candidateId: { in: ids } } },
    select: { status: true, assignment: { select: { candidateId: true } } },
  });
  const by = new Map<string, (typeof rows)[number]['status'][]>();
  for (const r of rows) {
    const list = by.get(r.assignment.candidateId) ?? [];
    list.push(r.status);
    by.set(r.assignment.candidateId, list);
  }
  return new Map(ids.map((id) => [id, reliability(by.get(id) ?? [])]));
}

const fill = <T>(keep: T | null, from: T | null) => keep ?? from;
const union = <T>(a: T[], b: T[]) => [...new Set([...a, ...b])];

/**
 * Folds a duplicate record into the one being kept: applications, assignments and notes move
 * across, empty details are filled in, and the duplicate is hidden and points at the kept record
 * (so a form sent later with its phone number lands on the kept record).
 */
export async function mergeCandidates(db: Db, keepId: string, duplicateId: string) {
  if (keepId === duplicateId)
    throw new HttpError(400, 'BAD_REQUEST', 'Choose a different record to merge.');
  const [keep, dup] = await Promise.all([
    db.candidate.findFirst({ where: { id: keepId, deletedAt: null } }),
    db.candidate.findFirst({ where: { id: duplicateId, deletedAt: null } }),
  ]);
  if (!keep || !dup) throw new HttpError(404, 'NOT_FOUND', 'Candidate not found');

  // Applications: one per job, so the kept record's application wins where both applied.
  const keptJobs = new Set(
    (
      await db.application.findMany({ where: { candidateId: keepId }, select: { jobId: true } })
    ).map((a) => a.jobId),
  );
  const dupApps = await db.application.findMany({
    where: { candidateId: duplicateId },
    select: { id: true, jobId: true },
  });
  const clash = dupApps.filter((a) => keptJobs.has(a.jobId)).map((a) => a.id);
  if (clash.length) await db.application.deleteMany({ where: { id: { in: clash } } });
  await db.application.updateMany({
    where: { candidateId: duplicateId },
    data: { candidateId: keepId },
  });
  await db.assignment.updateMany({
    where: { candidateId: duplicateId },
    data: { candidateId: keepId },
  });
  await db.candidateNote.updateMany({
    where: { candidateId: duplicateId },
    data: { candidateId: keepId },
  });
  await db.candidate.updateMany({
    where: { mergedIntoId: duplicateId },
    data: { mergedIntoId: keepId },
  });

  const kept = await db.candidate.update({
    where: { id: keepId },
    data: {
      email: fill(keep.email, dup.email),
      dateOfBirth: fill(keep.dateOfBirth, dup.dateOfBirth),
      gender: fill(keep.gender, dup.gender),
      address: fill(keep.address, dup.address),
      nicLast4: fill(keep.nicLast4, dup.nicLast4),
      experience: fill(keep.experience, dup.experience),
      heightCm: fill(keep.heightCm, dup.heightCm),
      photoKey: fill(keep.photoKey, dup.photoKey),
      cvKey: fill(keep.cvKey, dup.cvKey),
      rating: fill(keep.rating, dup.rating),
      languages: union(keep.languages, dup.languages),
      availability: union(keep.availability, dup.availability),
      interests: union(keep.interests, dup.interests),
      isJobSeeker: keep.isJobSeeker || dup.isJobSeeker,
      isPromoter: keep.isPromoter || dup.isPromoter,
      whatsappOptIn: keep.whatsappOptIn || dup.whatsappOptIn,
      consentAt: keep.consentAt > dup.consentAt ? keep.consentAt : dup.consentAt,
    },
  });
  await db.candidate.update({
    where: { id: duplicateId },
    data: {
      mergedIntoId: keepId,
      deletedAt: new Date(),
      // Files now belong to the kept record (or are removed below if it already had its own).
      photoKey: null,
      cvKey: null,
    },
  });
  // The kept record had its own files: the duplicate's are no longer referenced.
  const orphaned = [
    keep.photoKey && dup.photoKey ? dup.photoKey : null,
    keep.cvKey && dup.cvKey ? dup.cvKey : null,
  ].filter((k): k is string => Boolean(k));
  return { kept, before: { keep, dup }, orphaned };
}

/** Removes stored files, logging (not failing) if one can't be removed. */
export async function deleteFiles(keys: string[]) {
  for (const k of keys) {
    await storage
      .delete(k)
      .catch((err: unknown) => logger.warn({ err, key: k }, 'Could not delete file'));
  }
}

/**
 * "Delete my data" (PDPA): erases personal details, notes and files, and keeps only what must be
 * kept for pay and attendance records, under an anonymous name. Cannot be undone.
 */
export async function anonymiseCandidate(db: Db, id: string, now = new Date()) {
  const c = await db.candidate.findFirst({ where: { id, anonymisedAt: null } });
  if (!c) throw new HttpError(404, 'NOT_FOUND', 'Candidate not found');
  const files = await eraseCandidate(db, c, now);
  // Older records merged into this one (at any depth) belong to the same person: erase them too.
  let parents = [id];
  while (parents.length > 0) {
    const merged = await db.candidate.findMany({
      where: { mergedIntoId: { in: parents }, anonymisedAt: null },
    });
    for (const m of merged) files.push(...(await eraseCandidate(db, m, now)));
    parents = merged.map((m) => m.id);
  }
  return files;
}

async function eraseCandidate(db: Db, c: Candidate, now: Date) {
  const id = c.id;
  await db.candidateNote.deleteMany({ where: { candidateId: id } });
  await db.application.updateMany({ where: { candidateId: id }, data: { message: null } });
  await db.candidate.update({
    where: { id },
    data: {
      name: 'Deleted candidate',
      phone: `deleted:${id}`,
      email: null,
      dateOfBirth: null,
      gender: null,
      address: null,
      nicLast4: null,
      experience: null,
      heightCm: null,
      photoKey: null,
      cvKey: null,
      notes: null,
      rating: null,
      languages: [],
      availability: [],
      interests: [],
      whatsappOptIn: false,
      status: 'INACTIVE',
      statusReason: 'Personal data deleted on request',
      anonymisedAt: now,
      deletedAt: c.deletedAt ?? now,
    },
  });
  return [c.photoKey, c.cvKey].filter((k): k is string => Boolean(k));
}
