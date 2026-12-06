import { z } from 'zod';
import { ageOn, colomboToday } from './age.js';
import {
  AVAILABILITY,
  BUDGET_RANGES,
  DISTRICTS,
  GENDERS,
  INTERESTS,
  LANGUAGES,
  MIN_PROMOTER_AGE,
  SENDER_TYPES,
  SERVICE_NEEDS,
  STAFFING_NEEDS,
} from './constants.js';
import { normalisePhone } from './phone.js';

/**
 * Public form schemas, used by the website (React Hook Form) and the API (request validation).
 * Files (CV, photo) are sent alongside as multipart parts and checked separately.
 */

const keys = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const name = z
  .string()
  .trim()
  .min(2, 'Enter your full name')
  .max(100, 'Keep it under 100 characters');
export const phone = z
  .string()
  .trim()
  .min(1, 'Enter a phone number')
  .refine((v) => normalisePhone(v) !== null, 'Enter a Sri Lankan number, e.g. 077 123 4567');
const email = z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address'));
const optionalEmail = z.union([z.literal(''), email]).optional();
const optionalText = (max: number) =>
  z.string().trim().max(max, `Keep it under ${max} characters`).optional();
const district = z.enum(DISTRICTS, 'Choose a district');
const consent = z.literal(true, 'Please agree to the privacy notice');
const optionalDate = z.union([z.literal(''), z.string().regex(DATE, 'Choose a date')]).optional();

export const applicationSchema = z.object({
  jobSlug: z.string().min(1),
  name,
  phone,
  email: optionalEmail,
  message: optionalText(2000),
  consent,
});
export type ApplicationInput = z.input<typeof applicationSchema>;

export const registrationSchema = z.object({
  name,
  dateOfBirth: z
    .string()
    .regex(DATE, 'Enter your date of birth')
    .refine(
      (d) => ageOn(d, colomboToday()) >= MIN_PROMOTER_AGE,
      `You must be ${MIN_PROMOTER_AGE} or older to register`,
    )
    .refine((d) => ageOn(d, colomboToday()) <= 80, 'Check the year of birth'),
  phone,
  email: optionalEmail,
  gender: z.union([z.literal(''), z.enum(keys(GENDERS))]).optional(),
  district,
  availability: z.array(z.enum(keys(AVAILABILITY))).min(1, 'Choose at least one'),
  interests: z.array(z.enum(keys(INTERESTS))).min(1, 'Choose at least one'),
  languages: z.array(z.enum(keys(LANGUAGES))).default([]),
  experience: optionalText(2000),
  heightCm: z
    .union([
      z.literal(''),
      z.coerce
        .number()
        .int('Whole centimetres')
        .min(120, 'Check your height')
        .max(220, 'Check your height'),
    ])
    .optional(),
  whatsappOptIn: z.boolean().default(false),
  consent,
});
export type RegistrationInput = z.input<typeof registrationSchema>;

export const serviceRequestSchema = z
  .object({
    need: z.enum(keys(SERVICE_NEEDS)),
    companyName: z.string().trim().min(2, 'Enter the company name').max(150),
    contactName: name,
    phone,
    email,
    roleTitle: optionalText(150),
    positions: z
      .union([z.literal(''), z.coerce.number().int().min(1, 'At least 1').max(1000, 'Up to 1,000')])
      .optional(),
    startDate: optionalDate,
    endDate: optionalDate,
    budgetRange: z.union([z.literal(''), z.enum(BUDGET_RANGES)]).optional(),
    district,
    detail: optionalText(4000),
    consent,
  })
  .superRefine((v, ctx) => {
    if (STAFFING_NEEDS.includes(v.need) && !v.roleTitle) {
      ctx.addIssue({ code: 'custom', path: ['roleTitle'], message: 'Enter the job title' });
    }
    if (v.startDate && v.endDate && v.endDate < v.startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'The end date is before the start date',
      });
    }
  });
export type ServiceRequestInput = z.input<typeof serviceRequestSchema>;

export const messageSchema = z.object({
  name,
  contact: z
    .string()
    .trim()
    .min(1, 'Enter a phone number or email')
    .max(200)
    .refine(
      (v) => normalisePhone(v) !== null || z.email().safeParse(v).success,
      'Enter a phone number or an email address',
    ),
  senderType: z.enum(keys(SENDER_TYPES)),
  body: z
    .string()
    .trim()
    .min(5, 'Write a short message')
    .max(4000, 'Keep it under 4,000 characters'),
  consent,
});
export type MessageInput = z.input<typeof messageSchema>;
