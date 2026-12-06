/** Lists and labels used by both the website and the API. */

export const DISTRICTS = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Monaragala',
  'Ratnapura',
  'Kegalle',
  'Island-wide',
] as const;
export type District = (typeof DISTRICTS)[number];

export const JOB_TYPES = {
  PART_TIME: 'Part-time',
  PERMANENT: 'Permanent',
  PROMOTION: 'Promotion',
  EVENT: 'Event',
} as const;
export type JobType = keyof typeof JOB_TYPES;

export const DURATIONS = {
  ONE_DAY: 'One day',
  FEW_DAYS: 'A few days',
  ONE_WEEK: 'One week',
  ONE_MONTH: 'One month',
  ONGOING: 'Ongoing',
} as const;
export type Duration = keyof typeof DURATIONS;

export const PAY_BASES = {
  PER_DAY: 'Per day',
  PER_HOUR: 'Per hour',
  PER_MONTH: 'Per month',
  FIXED: 'Fixed fee',
} as const;
export type PayBasis = keyof typeof PAY_BASES;
/** Short suffix after an amount: "LKR 3,500 / day". */
export const PAY_SUFFIX: Record<PayBasis, string> = {
  PER_DAY: '/ day',
  PER_HOUR: '/ hour',
  PER_MONTH: '/ month',
  FIXED: 'fixed',
};

export const WORKING_DAYS = {
  EVERY_DAY: 'Every day',
  WEEKDAYS: 'Weekdays',
  WEEKENDS: 'Weekends',
  CUSTOM: 'Selected dates',
} as const;
export type WorkingDays = keyof typeof WORKING_DAYS;

export const AVAILABILITY = {
  WEEKDAYS: 'Weekdays',
  WEEKENDS: 'Weekends',
  EVENINGS: 'Evenings',
  HOLIDAYS: 'Holidays',
} as const;
export type Availability = keyof typeof AVAILABILITY;

export const INTERESTS = {
  PROMOTIONS: 'Promotions',
  EVENTS: 'Events',
  PART_TIME: 'Part-time',
  PERMANENT: 'Permanent',
} as const;
export type Interest = keyof typeof INTERESTS;

export const LANGUAGES = { SINHALA: 'Sinhala', TAMIL: 'Tamil', ENGLISH: 'English' } as const;
export type Language = keyof typeof LANGUAGES;

export const GENDERS = { FEMALE: 'Female', MALE: 'Male', OTHER: 'Other' } as const;
export type Gender = keyof typeof GENDERS;

export const SERVICE_NEEDS = {
  PERMANENT_STAFF: 'Permanent staff',
  PART_TIME_STAFF: 'Part-time staff',
  PROMOTION: 'Promotion',
  EVENT: 'Event',
  ADVERTISING: 'Advertising',
} as const;
export type ServiceNeed = keyof typeof SERVICE_NEEDS;
/** Needs that hire people (ask for a job title and positions) rather than book a service. */
export const STAFFING_NEEDS: readonly ServiceNeed[] = ['PERMANENT_STAFF', 'PART_TIME_STAFF'];

export const BUDGET_RANGES = [
  'Not sure yet',
  'Under LKR 100,000',
  'LKR 100,000 – 500,000',
  'LKR 500,000 – 1,500,000',
  'Above LKR 1,500,000',
] as const;

export const SENDER_TYPES = {
  JOB_SEEKER: 'Job seeker',
  EMPLOYER: 'Company or employer',
  CLIENT: 'Business client',
  OTHER: 'Other',
} as const;
export type SenderType = keyof typeof SENDER_TYPES;

/**
 * Upload limits. Types are checked again on the server from the file's contents. A CV and a photo
 * together must stay under Vercel's 4.5 MB request limit.
 */
export const UPLOADS = {
  cv: {
    maxBytes: 3 * 1024 * 1024,
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    extensions: ['.pdf', '.doc', '.docx'],
    label: 'PDF, DOC or DOCX, up to 3 MB',
  },
  photo: {
    maxBytes: 1 * 1024 * 1024,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    label: 'JPG, PNG or WebP, up to 1 MB',
  },
} as const;
export type UploadKind = keyof typeof UPLOADS;

export const MIN_PROMOTER_AGE = 18;
export const TIME_ZONE = 'Asia/Colombo';
