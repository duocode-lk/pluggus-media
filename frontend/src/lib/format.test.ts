import { describe, expect, it } from 'vitest';
import type { PublicJob } from './types';
import { dateRange, formatLKR, payLabel, shortDate, time12, timeRange, whenLabel } from './format';

describe('format', () => {
  it('formats rupees', () => {
    expect(formatLKR(3500)).toBe('LKR 3,500');
    expect(formatLKR(1234.5)).toBe('LKR 1,234.50');
    expect(payLabel({ payRate: 3500, payBasis: 'PER_DAY' })).toMatch(/^LKR 3,500 /);
  });

  it('reads date keys without time zone drift', () => {
    expect(shortDate('2026-12-12')).toBe('Sat 12 Dec');
    expect(dateRange('2026-12-12', '2026-12-13')).toBe('Sat 12 – Sun 13 Dec');
    expect(dateRange('2026-12-28', '2027-01-03')).toBe('28 Dec – 3 Jan');
    expect(dateRange('2026-12-12', null)).toBe('Sat 12 Dec');
  });

  it('shows 12-hour times', () => {
    expect(time12('00:00')).toBe('12 am');
    expect(time12('17:30')).toBe('5:30 pm');
    expect(timeRange(null, null)).toBeNull();
  });
});

describe('whenLabel', () => {
  const base = {
    type: 'PART_TIME',
    customDates: [],
    shiftStart: null,
    shiftEnd: null,
    endDate: null,
  } as unknown as PublicJob;
  it('describes day patterns without day names', () => {
    expect(whenLabel({ ...base, workingDays: 'WEEKDAYS', startDate: '2026-11-29' })).toBe(
      'Weekdays, from 29 Nov',
    );
    expect(
      whenLabel({
        ...base,
        workingDays: 'WEEKENDS',
        startDate: '2026-11-22',
        endDate: '2026-12-21',
      }),
    ).toBe('Weekends, 22 Nov – 21 Dec');
    expect(whenLabel({ ...base, workingDays: 'EVERY_DAY', startDate: '2026-12-04' })).toBe(
      'From Fri 4 Dec',
    );
  });
});
