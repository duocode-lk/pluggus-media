import type { z } from 'zod';
import type { Candidate } from '../generated/prisma/client.js';
import { fromDateKey, todayKey } from '../lib/dates.js';
import { HttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import type { CheckedFile } from '../lib/uploads.js';
import { normalisePhone } from '../shared/phone.js';
import type {
  applicationSchema,
  messageSchema,
  registrationSchema,
  serviceRequestSchema,
} from '../shared/schemas.js';
import { storage } from '../storage/index.js';
import type { Db } from './db-types.js';
import { prisma } from '../db.js';

type Application = z.output<typeof applicationSchema>;
type Registration = z.output<typeof registrationSchema>;
type ServiceRequestIn = z.output<typeof serviceRequestSchema>;
type MessageIn = z.output<typeof messageSchema>;

/** Empty strings from optional form fields become null. */
const blank = <T>(v: T | '' | undefined): T | null => (v === '' || v === undefined ? null : v);

/** The schema has already checked the number; this only turns it into +94 form. */
const phoneOf = (raw: string) => normalisePhone(raw) ?? raw;

/**
 * The candidate with this phone number, following merges to the record that was kept.
 * Public forms match people on their phone number so one person is one candidate.
 */
async function candidateByPhone(db: Db, phone: string): Promise<Candidate | null> {
  let found = await db.candidate.findUnique({ where: { phone } });
  for (let hops = 0; found?.mergedIntoId && hops < 5; hops++) {
    found = await db.candidate.findUnique({ where: { id: found.mergedIntoId } });
  }
  return found;
}

/**
 * Stores the uploaded file, runs the database work, then removes files it replaced.
 * If the database work fails, the new file is removed again.
 */
async function withFile<T>(
  file: CheckedFile | null,
  work: (key: string | null) => Promise<{ result: T; replacedKey?: string | null }>,
): Promise<T> {
  if (file) await storage.put(file.key, file.body, file.contentType);
  let outcome: { result: T; replacedKey?: string | null };
  try {
    outcome = await work(file?.key ?? null);
  } catch (err) {
    if (file) await storage.delete(file.key).catch(() => undefined);
    throw err;
  }
  if (outcome.replacedKey && outcome.replacedKey !== file?.key) {
    await storage
      .delete(outcome.replacedKey)
      .catch((err: unknown) =>
        logger.warn({ err, key: outcome.replacedKey }, 'Could not delete replaced file'),
      );
  }
  return outcome.result;
}

/** Apply for a job. Re-applying updates the earlier application instead of adding another. */
export async function submitApplication(
  input: Application,
  cv: CheckedFile | null,
  now = new Date(),
) {
  const row = await prisma.job.findFirst({
    where: { slug: input.jobSlug, deletedAt: null, status: { not: 'DRAFT' } },
    select: {
      id: true,
      district: true,
      status: true,
      closingDate: true,
      company: { select: { industry: true } },
    },
  });
  if (!row) {
    throw new HttpError(404, 'JOB_NOT_FOUND', 'This job is no longer on the board.');
  }
  const open =
    row.status === 'OPEN' && (!row.closingDate || row.closingDate >= fromDateKey(todayKey(now)));
  if (!open) throw new HttpError(409, 'JOB_CLOSED', 'This job is no longer taking applications.');

  const phone = phoneOf(input.phone);
  const email = blank(input.email);
  return withFile(cv, (cvKey) =>
    prisma.$transaction(async (tx) => {
      const existing = await candidateByPhone(tx, phone);
      const candidate = existing
        ? await tx.candidate.update({
            where: { id: existing.id },
            data: {
              isJobSeeker: true,
              email: existing.email ?? email,
              cvKey: cvKey ?? existing.cvKey,
              consentAt: now,
              deletedAt: null,
            },
          })
        : await tx.candidate.create({
            data: {
              name: input.name,
              phone,
              email,
              // The form doesn't ask; the job's district is the best first guess for staff to correct.
              district: row.district,
              isJobSeeker: true,
              cvKey,
              consentAt: now,
              source: 'WEBSITE',
            },
          });
      const before = await tx.application.findUnique({
        where: { candidateId_jobId: { candidateId: candidate.id, jobId: row.id } },
        select: { id: true },
      });
      await tx.application.upsert({
        where: { candidateId_jobId: { candidateId: candidate.id, jobId: row.id } },
        create: {
          candidateId: candidate.id,
          jobId: row.id,
          message: blank(input.message),
          consentAt: now,
          source: 'WEBSITE',
        },
        update: { ...(input.message ? { message: input.message } : {}), consentAt: now },
      });
      return {
        result: { alreadyApplied: Boolean(before) },
        replacedKey: cvKey && existing?.cvKey !== cvKey ? existing?.cvKey : null,
      };
    }),
  );
}

/** Register as promotional staff. Registering again updates the promoter details. */
export async function registerPromoter(
  input: Registration,
  photo: CheckedFile | null,
  now = new Date(),
) {
  const phone = phoneOf(input.phone);
  const details = {
    email: blank(input.email),
    dateOfBirth: fromDateKey(input.dateOfBirth),
    gender: blank(input.gender),
    district: input.district,
    availability: input.availability,
    interests: input.interests,
    languages: input.languages,
    experience: blank(input.experience),
    heightCm: blank(input.heightCm),
    whatsappOptIn: input.whatsappOptIn,
    isPromoter: true,
    consentAt: now,
  };
  return withFile(photo, (photoKey) =>
    prisma.$transaction(async (tx) => {
      const existing = await candidateByPhone(tx, phone);
      if (existing) {
        await tx.candidate.update({
          where: { id: existing.id },
          data: {
            ...details,
            // Keep what staff already have when the form leaves it empty; names are left to staff.
            email: details.email ?? existing.email,
            experience: details.experience ?? existing.experience,
            photoKey: photoKey ?? existing.photoKey,
            deletedAt: null,
          },
        });
        return { result: { updated: true }, replacedKey: photoKey ? existing.photoKey : null };
      }
      await tx.candidate.create({
        data: { ...details, name: input.name, phone, photoKey, source: 'WEBSITE' },
      });
      return { result: { updated: false } };
    }),
  );
}

/** A company asks for staff or a service. Linked to a known company with the same name. */
export async function createServiceRequest(input: ServiceRequestIn, now = new Date()) {
  const company = await prisma.company.findFirst({
    where: { name: { equals: input.companyName, mode: 'insensitive' }, deletedAt: null },
    select: { id: true },
  });
  const startDate = blank(input.startDate);
  const endDate = blank(input.endDate);
  await prisma.serviceRequest.create({
    data: {
      companyId: company?.id ?? null,
      companyName: input.companyName,
      contactName: input.contactName,
      phone: phoneOf(input.phone),
      email: input.email,
      need: input.need,
      roleTitle: blank(input.roleTitle),
      positions: blank(input.positions),
      startDate: startDate ? fromDateKey(startDate) : null,
      endDate: endDate ? fromDateKey(endDate) : null,
      budgetRange: blank(input.budgetRange),
      district: input.district,
      detail: blank(input.detail),
      consentAt: now,
    },
  });
}

/** A message from the contact form. A phone number is stored in +94 form, an email in lower case. */
export async function createMessage(input: MessageIn, now = new Date()) {
  const contact = normalisePhone(input.contact) ?? input.contact.toLowerCase();
  await prisma.message.create({
    data: {
      name: input.name,
      contact,
      senderType: input.senderType,
      body: input.body,
      consentAt: now,
    },
  });
}
