import { z } from 'zod';
import {
  AVAILABILITY,
  DISTRICTS,
  GENDERS,
  INTERESTS,
  JOB_TYPES,
  LANGUAGES,
  PAY_BASES,
  WORKING_DAYS,
} from './constants.js';
import { normalisePhone } from './phone.js';

/** Labels for the dashboard, and the forms staff fill in (checked the same way by the API). */

export const JOB_STATUSES = {
  DRAFT: 'Draft',
  OPEN: 'Open',
  CLOSED: 'Closed',
  FILLED: 'Filled',
  COMPLETED: 'Completed',
} as const;
export type JobStatus = keyof typeof JOB_STATUSES;

/** Which status a job may move to from each status. */
export const JOB_TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  DRAFT: ['OPEN'],
  OPEN: ['CLOSED', 'FILLED', 'COMPLETED', 'DRAFT'],
  CLOSED: ['OPEN', 'FILLED', 'COMPLETED'],
  FILLED: ['OPEN', 'CLOSED', 'COMPLETED'],
  COMPLETED: ['CLOSED'],
};

export const APPLICATION_STATUSES = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW: 'Interview',
  PLACED: 'Placed',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
} as const;
export type ApplicationStatus = keyof typeof APPLICATION_STATUSES;

export const REQUEST_STATUSES = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  QUOTED: 'Quoted',
  WON: 'Won',
  LOST: 'Lost',
} as const;
export type RequestStatus = keyof typeof REQUEST_STATUSES;

export const MESSAGE_STATUSES = { NEW: 'New', REPLIED: 'Replied', CLOSED: 'Closed' } as const;
export type MessageStatus = keyof typeof MESSAGE_STATUSES;

export const CANDIDATE_STATUSES = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  BLACKLISTED: 'Blacklisted',
} as const;
export type CandidateStatus = keyof typeof CANDIDATE_STATUSES;

export const SOURCES = {
  WEBSITE: 'Website',
  WHATSAPP: 'WhatsApp',
  FACEBOOK: 'Facebook',
  WALK_IN: 'Walk-in',
  REFERRAL: 'Referral',
  STAFF: 'Added by staff',
} as const;
export type Source = keyof typeof SOURCES;

export const COMPANY_KINDS = {
  EMPLOYER: 'Employer',
  CLIENT: 'Client',
  BOTH: 'Employer and client',
} as const;
export type CompanyKind = keyof typeof COMPANY_KINDS;

export const ASSIGNMENT_STATUSES = {
  OFFERED: 'Offered',
  CONFIRMED: 'Confirmed',
  DECLINED: 'Declined',
  STANDBY: 'Standby',
  REPLACED: 'Replaced',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
} as const;
export type AssignmentStatus = keyof typeof ASSIGNMENT_STATUSES;

export const ATTENDANCE_STATUSES = {
  PRESENT: 'Present',
  LATE: 'Late',
  LEFT_EARLY: 'Left early',
  ABSENT_NOTICE: 'Absent with notice',
  NO_SHOW: 'No-show',
  REPLACED: 'Replaced',
} as const;
export type AttendanceStatus = keyof typeof ATTENDANCE_STATUSES;

export const PAY_STATUSES = { PENDING: 'Pending', APPROVED: 'Approved', PAID: 'Paid' } as const;
export type PayStatus = keyof typeof PAY_STATUSES;

// ── Field helpers ────────────────────────────────────────────────────────────────────────────
const keys = <T extends Record<string, string>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Empty inputs ('' or missing) become null. */
const blankToNull = (v: unknown) => (v === '' || v === undefined ? null : v);
const nullable = <T extends z.ZodType>(schema: T) => z.preprocess(blankToNull, schema.nullable());
const text = (max: number, message = `Keep it under ${max.toLocaleString('en')} characters`) =>
  z.string().trim().max(max, message);
const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : blankToNull(v)),
    text(max).nullable(),
  );
const date = (message = 'Choose a date') => z.string().regex(DATE, message);
const time = z.string().regex(TIME, 'Use a time like 09:00');
const money = (label: string) =>
  z.coerce
    .number(`Enter the ${label}`)
    .min(0, `The ${label} can't be negative`)
    .max(10_000_000, 'Check the amount');
const id = z.string().min(1).max(40);
const phone = z
  .string()
  .trim()
  .min(1, 'Enter a phone number')
  .refine((v) => normalisePhone(v) !== null, 'Enter a Sri Lankan number, e.g. 077 123 4567');
const email = z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address'));

// ── Jobs ─────────────────────────────────────────────────────────────────────────────────────
export const jobInput = z
  .object({
    title: text(150).min(3, 'Enter a job title'),
    companyId: nullable(id),
    ownerId: nullable(id),
    type: z.enum(keys(JOB_TYPES)),
    description: text(8000).min(10, 'Describe the job in a sentence or two'),
    requirements: optionalText(4000),
    district: z.enum(DISTRICTS, 'Choose a district'),
    siteAddress: optionalText(300),
    startDate: nullable(date()),
    endDate: nullable(date()),
    workingDays: z.enum(keys(WORKING_DAYS)),
    customDates: z.array(date()).max(180, 'Up to 180 dates').default([]),
    shiftStart: nullable(time),
    shiftEnd: nullable(time),
    peoplePerDay: nullable(
      z.coerce.number().int('Whole people only').min(1, 'At least 1').max(1000),
    ),
    payBasis: z.enum(keys(PAY_BASES)),
    payRate: money('pay rate'),
    clientRate: nullable(money('client rate')),
    closingDate: nullable(date()),
    isFeatured: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    if (v.startDate && v.endDate && v.endDate < v.startDate)
      issue('endDate', 'The end date is before the start date');
    if (v.endDate && !v.startDate && v.workingDays !== 'CUSTOM')
      issue('startDate', 'Add a start date');
    if (v.workingDays === 'CUSTOM' && v.type !== 'PERMANENT' && v.customDates.length === 0) {
      issue('customDates', 'Pick at least one date');
    }
    if (Boolean(v.shiftStart) !== Boolean(v.shiftEnd)) {
      issue(v.shiftStart ? 'shiftEnd' : 'shiftStart', 'Add both the start and end time');
    }
    if (v.shiftStart && v.shiftEnd && v.shiftStart === v.shiftEnd)
      issue('shiftEnd', 'The shift needs some length');
  });
export type JobInput = z.input<typeof jobInput>;
export type JobValues = z.output<typeof jobInput>;

export const jobStatusInput = z.object({ status: z.enum(keys(JOB_STATUSES)) });

// ── Applications, requests, messages ─────────────────────────────────────────────────────────
export const applicationUpdate = z
  .object({ status: z.enum(keys(APPLICATION_STATUSES)), assignedToId: nullable(id) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change');

export const applicationBulkUpdate = z.object({
  ids: z.array(id).min(1, 'Choose at least one application').max(200),
  status: z.enum(keys(APPLICATION_STATUSES)),
});

export const requestUpdate = z
  .object({
    status: z.enum(keys(REQUEST_STATUSES)),
    assignedToId: nullable(id),
    staffNotes: optionalText(4000),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change');

export const messageUpdate = z.object({ status: z.enum(keys(MESSAGE_STATUSES)) });

// ── Candidates ───────────────────────────────────────────────────────────────────────────────
export const candidateInput = z
  .object({
    name: text(100).min(2, 'Enter the full name'),
    phone,
    email: nullable(email),
    dateOfBirth: nullable(date('Enter a date of birth')),
    gender: nullable(z.enum(keys(GENDERS))),
    district: z.enum(DISTRICTS, 'Choose a district'),
    address: optionalText(300),
    nicLast4: nullable(
      z
        .string()
        .trim()
        .regex(/^[0-9vVxX]{4}$/, 'Last 4 characters of the NIC'),
    ),
    languages: z.array(z.enum(keys(LANGUAGES))).default([]),
    availability: z.array(z.enum(keys(AVAILABILITY))).default([]),
    interests: z.array(z.enum(keys(INTERESTS))).default([]),
    experience: optionalText(2000),
    heightCm: nullable(
      z.coerce
        .number()
        .int('Whole centimetres')
        .min(120, 'Check the height')
        .max(220, 'Check the height'),
    ),
    isJobSeeker: z.boolean().default(false),
    isPromoter: z.boolean().default(false),
    whatsappOptIn: z.boolean().default(false),
    source: z.enum(keys(SOURCES)).default('STAFF'),
    status: z.enum(keys(CANDIDATE_STATUSES)).default('ACTIVE'),
    statusReason: optionalText(500),
    rating: nullable(z.coerce.number().int().min(1, '1 to 5').max(5, '1 to 5')),
  })
  .superRefine((v, ctx) => {
    if (v.status !== 'ACTIVE' && !v.statusReason) {
      ctx.addIssue({
        code: 'custom',
        path: ['statusReason'],
        message: 'Say why, for the rest of the team',
      });
    }
  });
export type CandidateInput = z.input<typeof candidateInput>;
export type CandidateValues = z.output<typeof candidateInput>;

/** Staff adding someone by hand confirm the person agreed to the privacy notice. */
export const candidateCreate = z.intersection(
  candidateInput,
  z.object({ consent: z.literal(true, 'Confirm the person agreed to the privacy notice') }),
);

export const noteInput = z.object({ body: text(4000).min(1, 'Write a note') });
export const mergeInput = z.object({ duplicateId: id });
export const anonymiseInput = z.object({ confirm: z.literal(true, 'Confirm the deletion') });

// ── Companies ────────────────────────────────────────────────────────────────────────────────
export const companyInput = z.object({
  name: text(150).min(2, 'Enter the company name'),
  kind: z.enum(keys(COMPANY_KINDS)),
  industry: optionalText(100),
  address: optionalText(300),
  district: nullable(z.enum(DISTRICTS)),
  billingNotes: optionalText(2000),
});
export type CompanyInput = z.input<typeof companyInput>;

export const contactInput = z.object({
  name: text(100).min(2, 'Enter a name'),
  role: optionalText(100),
  phone,
  email,
});
export type ContactInput = z.input<typeof contactInput>;

// ── Scheduling ───────────────────────────────────────────────────────────────────────────────
/** Statuses staff set by hand. REPLACED is set only by "Replace" (with a standby person). */
export const SETTABLE_ASSIGNMENT_STATUSES = [
  'OFFERED',
  'CONFIRMED',
  'DECLINED',
  'STANDBY',
  'CANCELLED',
  'COMPLETED',
] as const satisfies readonly AssignmentStatus[];

/** Attendance staff mark by hand (REPLACED comes from "Replace"). */
export const MARKABLE_ATTENDANCE = [
  'PRESENT',
  'LATE',
  'LEFT_EARLY',
  'ABSENT_NOTICE',
  'NO_SHOW',
] as const satisfies readonly AttendanceStatus[];

export const assignInput = z
  .object({
    candidateIds: z.array(id).min(1, 'Choose at least one person').max(50, 'Up to 50 at a time'),
    allDays: z.boolean(),
    shiftIds: z.array(id).max(400).default([]),
    status: z.enum(['OFFERED', 'CONFIRMED', 'STANDBY']).default('OFFERED'),
    rate: nullable(money('rate')),
    role: optionalText(100),
  })
  .refine((v) => v.allDays || v.shiftIds.length > 0, {
    path: ['shiftIds'],
    message: 'Pick the days, or choose all days',
  });
export type AssignInput = z.input<typeof assignInput>;

export const assignmentUpdate = z
  .object({
    status: z.enum(SETTABLE_ASSIGNMENT_STATUSES),
    allDays: z.boolean(),
    shiftIds: z.array(id).max(400),
    rate: money('rate'),
    role: optionalText(100),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change')
  .refine((v) => v.allDays !== false || (v.shiftIds?.length ?? 0) > 0, {
    path: ['shiftIds'],
    message: 'Pick at least one day',
  });

export const attendanceInput = z
  .object({
    assignmentId: id,
    shiftId: id,
    status: z.enum(MARKABLE_ATTENDANCE),
    checkIn: nullable(time),
    checkOut: nullable(time),
    note: optionalText(500),
  })
  .refine((v) => !(v.checkOut && !v.checkIn), {
    path: ['checkIn'],
    message: 'Add the check-in time too',
  });
export type AttendanceInput = z.input<typeof attendanceInput>;

export const approveDayInput = z.object({ date: date() });
export const replaceInput = z.object({ assignmentId: id, shiftId: id, standbyAssignmentId: id });
export const shiftUpdate = z
  .object({
    start: time,
    end: time,
    peopleNeeded: z.coerce.number().int('Whole people only').min(0).max(1000),
    notes: optionalText(500),
  })
  .refine((v) => v.start !== v.end, { path: ['end'], message: 'The shift needs some length' });
export type ShiftUpdate = z.input<typeof shiftUpdate>;
export const supervisorLinkInput = z.object({ date: date() });

// ── Pay ──────────────────────────────────────────────────────────────────────────────────────
export const payPaidInput = z.object({
  reference: text(80).min(2, 'Enter the bank or cash reference'),
});

// ── Staff users ──────────────────────────────────────────────────────────────────────────────
export const STAFF_ROLES = ['OWNER', 'MANAGER', 'RECRUITER', 'COORDINATOR'] as const;
export const staffCreate = z.object({
  name: text(100).min(2, 'Enter a name'),
  email,
  role: z.enum(STAFF_ROLES, 'Choose a role'),
  phone: nullable(phone.transform((v) => normalisePhone(v) ?? v)),
});
export type StaffCreate = z.input<typeof staffCreate>;
export const staffUpdate = staffCreate.omit({ email: true }).extend({ active: z.boolean() });
export type StaffUpdate = z.input<typeof staffUpdate>;

// ── Settings ─────────────────────────────────────────────────────────────────────────────────
const optionalPhone = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z.union([z.literal(''), phone.transform((v) => normalisePhone(v) ?? v)]),
);
const link = z.union([
  z.literal(''),
  z
    .string()
    .trim()
    .max(300)
    .regex(/^https:\/\/\S+$/, 'Use a full link starting with https://'),
]);

export const contactSettingInput = z.object({
  phone: optionalPhone,
  jobsPhone: optionalPhone,
  whatsapp: optionalPhone,
  email: z.union([z.literal(''), email]),
  officeHours: text(100),
  address: text(300),
});
export const socialSettingInput = z.object({
  facebook: link,
  instagram: link,
  tiktok: link,
  linkedin: link,
});
export const privacySettingInput = z.object({
  updated: text(40).min(1, 'Say when it was last updated'),
  text: text(20_000).min(20, 'Write the notice'),
});
export const facebookPageSettingInput = z.object({
  pageId: text(40).regex(/^\d*$/, 'Page IDs are numbers only'),
  pageName: text(100),
});
export const payDefaultsSettingInput = z.object({
  PER_DAY: money('day rate'),
  PER_HOUR: money('hourly rate'),
  PER_MONTH: money('monthly rate'),
  clientMarkupPercent: z.coerce
    .number('Enter a percentage')
    .min(0, "Can't be negative")
    .max(500, 'Check the percentage'),
});
export const SETTING_INPUTS = {
  contact: contactSettingInput,
  social: socialSettingInput,
  privacyNotice: privacySettingInput,
  facebookPage: facebookPageSettingInput,
  payDefaults: payDefaultsSettingInput,
} as const;
export type SettingKey = keyof typeof SETTING_INPUTS;
export type SettingsValues = { [K in SettingKey]: z.output<(typeof SETTING_INPUTS)[K]> };

// ── Reports ──────────────────────────────────────────────────────────────────────────────────
/** Report kinds and their titles, in menu order. */
export const REPORTS = {
  placements: 'Placements by month',
  'attendance-jobs': 'Attendance by job',
  'attendance-workers': 'Attendance by worker',
  'no-shows': 'No-shows',
  pay: 'Pay by job',
  billing: 'Client billing',
  jobs: 'Jobs by type and district',
  sources: 'Where people come from',
} as const;
export type ReportKind = keyof typeof REPORTS;

// ── Own account ──────────────────────────────────────────────────────────────────────────────
export const passwordChange = z
  .object({
    current: z.string().min(1, 'Enter your current password').max(200),
    next: z.string().min(10, 'Use at least 10 characters').max(200, 'Keep it under 200 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ['confirm'], message: 'The passwords don’t match' })
  .refine((v) => v.next !== v.current, {
    path: ['next'],
    message: 'Choose a password you haven’t used here',
  });
export type PasswordChange = z.input<typeof passwordChange>;
