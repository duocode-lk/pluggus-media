import { describe, expect, it } from 'vitest';
import {
  addDays,
  ageOn,
  eachDate,
  isAdult,
  isDateKey,
  shiftHours,
  todayKey,
} from '../../src/lib/dates.js';
import { formatLKR, roundMoney } from '../../src/lib/money.js';
import { formatPhone, normalisePhone } from '../../src/lib/phone.js';
import { slugify } from '../../src/lib/slug.js';

describe('dates', () => {
  it('takes today in Asia/Colombo, not UTC', () => {
    // 20:00 UTC on 5 Dec is 01:30 on 6 Dec in Colombo.
    expect(todayKey(new Date('2026-12-05T20:00:00Z'))).toBe('2026-12-06');
    expect(todayKey(new Date('2026-12-05T18:29:00Z'))).toBe('2026-12-05');
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
  it('lists dates inclusively', () => {
    expect(eachDate('2026-12-06', '2026-12-08')).toEqual([
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ]);
  });
  it('validates date keys', () => {
    expect(isDateKey('2026-02-29')).toBe(false);
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isDateKey('6/12/2026')).toBe(false);
  });
  it('measures shifts, including overnight ones', () => {
    expect(shiftHours('09:00', '17:00')).toBe(8);
    expect(shiftHours('17:30', '21:00')).toBe(3.5);
    expect(shiftHours('22:00', '06:00')).toBe(8);
  });
  it('computes age with the birthday boundary', () => {
    expect(ageOn('2008-12-06', '2026-12-06')).toBe(18);
    expect(ageOn('2008-12-07', '2026-12-06')).toBe(17);
    expect(isAdult('2008-12-06', '2026-12-06')).toBe(true);
    expect(isAdult('2008-12-07', '2026-12-06')).toBe(false);
  });
});

describe('phone numbers', () => {
  it.each([
    ['0771234567', '+94771234567'],
    ['077 123 4567', '+94771234567'],
    ['771234567', '+94771234567'],
    ['94771234567', '+94771234567'],
    ['+94 77 123 4567', '+94771234567'],
    ['0094-77-123-4567', '+94771234567'],
    ['(011) 234 5678', '+94112345678'],
  ])('normalises %s', (input, expected) => expect(normalisePhone(input)).toBe(expected));

  it.each(['', '12345', '077123456', '07712345678', '+1 555 123 4567', '0071234567', 'call me'])(
    'rejects %s',
    (input) => expect(normalisePhone(input)).toBeNull(),
  );

  it('formats for display', () => expect(formatPhone('+94771234567')).toBe('+94 77 123 4567'));
});

describe('money', () => {
  it('formats LKR', () => {
    expect(formatLKR(3500)).toBe('LKR 3,500');
    expect(formatLKR(1234567.5)).toBe('LKR 1,234,567.50');
    expect(formatLKR(0)).toBe('LKR 0');
  });
  it('rounds to cents', () => expect(roundMoney(1.005)).toBe(1.01));
});

describe('slugify', () => {
  it('makes URL-safe names', () => {
    expect(slugify('Brand promoter, supermarket sampling')).toBe(
      'brand-promoter-supermarket-sampling',
    );
    expect(slugify('Hosts & ushers — Café launch!')).toBe('hosts-and-ushers-cafe-launch');
    expect(slugify('***')).toBe('job');
  });
});
