import { describe, expect, it } from 'vitest';
import { colomboToday } from '../../src/shared/age.js';
import {
  applicationSchema,
  messageSchema,
  registrationSchema,
  serviceRequestSchema,
} from '../../src/shared/schemas.js';

const yearsAgo = (years: number, extraDays = 0) => {
  const [y, m, d] = colomboToday().split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y - years, m - 1, d - extraDays));
  return date.toISOString().slice(0, 10);
};

const fields = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.error?.issues.map((i) => i.path.join('.')) ?? [];

describe('registrationSchema', () => {
  const valid = {
    name: 'Nimesha Perera',
    dateOfBirth: yearsAgo(20),
    phone: '071 555 0182',
    district: 'Colombo',
    availability: ['WEEKENDS'],
    interests: ['PROMOTIONS'],
    consent: true,
  };
  it('accepts a complete registration', () => {
    const r = registrationSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data?.languages).toEqual([]);
  });
  it('requires age 18 or over, counting the birthday itself', () => {
    expect(registrationSchema.safeParse({ ...valid, dateOfBirth: yearsAgo(18) }).success).toBe(
      true,
    );
    expect(
      fields(registrationSchema.safeParse({ ...valid, dateOfBirth: yearsAgo(18, -1) })),
    ).toEqual(['dateOfBirth']);
  });
  it('requires consent, availability and interests', () => {
    const r = registrationSchema.safeParse({
      ...valid,
      consent: false,
      availability: [],
      interests: [],
    });
    expect(fields(r).sort()).toEqual(['availability', 'consent', 'interests']);
  });
  it('rejects unknown districts and non-Sri Lankan phones', () => {
    expect(
      fields(
        registrationSchema.safeParse({ ...valid, district: 'Negombo', phone: '+1 555 123 4567' }),
      ).sort(),
    ).toEqual(['district', 'phone']);
  });
  it('treats an empty height as not given and validates a real one', () => {
    expect(registrationSchema.safeParse({ ...valid, heightCm: '' }).success).toBe(true);
    expect(registrationSchema.safeParse({ ...valid, heightCm: '165' }).data?.heightCm).toBe(165);
    expect(registrationSchema.safeParse({ ...valid, heightCm: '20' }).success).toBe(false);
  });
});

describe('serviceRequestSchema', () => {
  const valid = {
    need: 'EVENT',
    companyName: 'Sample Foods (Pvt) Ltd',
    contactName: 'R. Silva',
    phone: '011 555 0100',
    email: 'r.silva@example.com',
    district: 'Colombo',
    consent: true,
  };
  it('accepts a service request without a job title', () => {
    expect(serviceRequestSchema.safeParse(valid).success).toBe(true);
  });
  it('needs a job title when hiring staff', () => {
    expect(fields(serviceRequestSchema.safeParse({ ...valid, need: 'PERMANENT_STAFF' }))).toEqual([
      'roleTitle',
    ]);
    expect(
      serviceRequestSchema.safeParse({ ...valid, need: 'PERMANENT_STAFF', roleTitle: 'Driver' })
        .success,
    ).toBe(true);
  });
  it('rejects an end date before the start date', () => {
    expect(
      fields(
        serviceRequestSchema.safeParse({
          ...valid,
          startDate: '2027-01-10',
          endDate: '2027-01-05',
        }),
      ),
    ).toEqual(['endDate']);
  });
});

describe('messageSchema and applicationSchema', () => {
  it('accepts a phone or an email as the contact', () => {
    const base = {
      name: 'Ayesha M.',
      senderType: 'JOB_SEEKER',
      body: 'Any weekend jobs in Kandy?',
      consent: true,
    };
    expect(messageSchema.safeParse({ ...base, contact: '075 555 0190' }).success).toBe(true);
    expect(messageSchema.safeParse({ ...base, contact: 'ayesha@example.com' }).success).toBe(true);
    expect(messageSchema.safeParse({ ...base, contact: 'tomorrow' }).success).toBe(false);
  });
  it('allows an empty optional email on applications', () => {
    const r = applicationSchema.safeParse({
      jobSlug: 'x',
      name: 'Kavin Raj',
      phone: '0765550129',
      email: '',
      consent: true,
    });
    expect(r.success).toBe(true);
  });
});
