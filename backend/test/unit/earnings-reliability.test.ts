import { describe, expect, it } from 'vitest';
import type { AttendanceStatus } from '../../src/generated/prisma/enums.js';
import { type WorkedShift, computeBilling, computePay } from '../../src/services/earnings.js';
import { reliability } from '../../src/services/reliability.js';

const shift = (
  status: AttendanceStatus,
  hoursWorked: number | null = null,
  approved = true,
): WorkedShift => ({
  status,
  hoursWorked,
  shiftHours: 8,
  approved,
});

describe('pay', () => {
  it('PER_DAY: present and late days × rate, left early pro-rated by hours', () => {
    const shifts = [
      shift('PRESENT'),
      shift('LATE'),
      shift('LEFT_EARLY', 4),
      shift('NO_SHOW'),
      shift('ABSENT_NOTICE'),
    ];
    expect(computePay('PER_DAY', 3500, shifts, 5)).toEqual({
      daysWorked: 2.5,
      hoursWorked: 20,
      amount: 8750,
    });
  });

  it('only approved attendance counts', () => {
    const shifts = [shift('PRESENT'), shift('PRESENT', null, false)];
    expect(computePay('PER_DAY', 3500, shifts, 2).amount).toBe(3500);
  });

  it('REPLACED shifts pay nothing to the person replaced', () => {
    expect(computePay('PER_DAY', 3500, [shift('REPLACED')], 1).amount).toBe(0);
  });

  it('PER_HOUR: total hours × rate, using shift hours when none recorded', () => {
    const shifts = [shift('PRESENT', 7.5), shift('LATE'), shift('LEFT_EARLY', 2)];
    expect(computePay('PER_HOUR', 450, shifts, 3)).toEqual({
      daysWorked: 2.25,
      hoursWorked: 17.5,
      amount: 7875,
    });
  });

  it('left early never counts as more than a day', () => {
    expect(computePay('PER_DAY', 1000, [shift('LEFT_EARLY', 10)], 1).daysWorked).toBe(1);
  });

  it('PER_MONTH and FIXED are pro-rated by days worked ÷ scheduled days', () => {
    const shifts = [shift('PRESENT'), shift('PRESENT'), shift('NO_SHOW'), shift('LATE')];
    expect(computePay('PER_MONTH', 60000, shifts, 20).amount).toBe(9000);
    expect(
      computePay('FIXED', 12000, [shift('PRESENT'), shift('PRESENT'), shift('PRESENT')], 3).amount,
    ).toBe(12000);
    expect(computePay('FIXED', 12000, [shift('PRESENT')], 3).amount).toBe(4000);
    expect(computePay('FIXED', 12000, [], 0).amount).toBe(0);
  });

  it('rounds to cents', () => {
    // 1 h of an 8 h shift = 0.125 days, stored as 0.13 so days × rate = amount exactly.
    expect(computePay('PER_DAY', 1000, [shift('LEFT_EARLY', 1)], 1)).toEqual({
      daysWorked: 0.13,
      hoursWorked: 1,
      amount: 130,
    });
    expect(computePay('FIXED', 10000, [shift('PRESENT')], 3).amount).toBe(3333.33);
  });
});

describe('client billing', () => {
  it('uses the same attendance as pay, at the client rate', () => {
    const shifts = [
      shift('PRESENT'),
      shift('LATE'),
      shift('NO_SHOW'),
      shift('ABSENT_NOTICE'),
      shift('REPLACED'),
    ];
    const pay = computePay('PER_DAY', 3500, shifts, 5);
    const bill = computeBilling('PER_DAY', 5500, shifts, 5);
    expect(bill).toEqual({
      daysWorked: pay.daysWorked,
      hoursWorked: pay.hoursWorked,
      amount: 11000,
    });
  });

  it('a replacement is billed once, through the replacement', () => {
    const original = computeBilling('PER_DAY', 5500, [shift('REPLACED')], 1);
    const replacement = computeBilling('PER_DAY', 5500, [shift('PRESENT')], 1);
    expect((original?.amount ?? 0) + (replacement?.amount ?? 0)).toBe(5500);
  });

  it('returns null without a client rate', () => {
    expect(computeBilling('PER_DAY', null, [shift('PRESENT')], 1)).toBeNull();
  });
});

describe('reliability', () => {
  it('is hidden before 3 marked shifts', () => {
    expect(reliability(['PRESENT', 'PRESENT'])).toEqual({ percent: null, marked: 2 });
  });
  it('weights late and left early at 0.8', () => {
    expect(reliability(['PRESENT', 'LATE', 'LEFT_EARLY', 'PRESENT', 'PRESENT']).percent).toBe(92);
  });
  it('ignores absences with notice, but counts no-shows and replacements', () => {
    expect(reliability(['PRESENT', 'PRESENT', 'ABSENT_NOTICE', 'NO_SHOW']).percent).toBe(67);
    expect(reliability(['PRESENT', 'PRESENT', 'PRESENT', 'REPLACED']).percent).toBe(75);
  });
  it('all absences with notice gives no score', () => {
    expect(reliability(['ABSENT_NOTICE', 'ABSENT_NOTICE', 'ABSENT_NOTICE']).percent).toBeNull();
  });
});
