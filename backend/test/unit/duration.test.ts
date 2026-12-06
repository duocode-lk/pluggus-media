import { describe, expect, it } from 'vitest';
import { type DurationInput, durationLabel, jobDuration } from '../../src/services/duration.js';

const job = (startDate: string | null, endDate: string | null): DurationInput => ({
  startDate,
  endDate,
  workingDays: 'EVERY_DAY',
  customDates: [],
});

describe('job duration labels', () => {
  it.each([
    ['2026-12-06', '2026-12-06', 'One day'],
    ['2026-12-06', '2026-12-07', 'A few days'],
    ['2026-12-06', '2026-12-11', 'A few days'], // 6 days
    ['2026-12-06', '2026-12-12', 'One week'], // 7 days
    ['2026-12-06', '2026-12-18', 'One week'], // 13 days
    ['2026-12-06', '2026-12-19', 'One month'], // 14 days
    ['2026-12-06', '2027-03-01', 'One month'],
    ['2026-12-06', null, 'Ongoing'],
    [null, null, 'Ongoing'],
  ])('%s → %s is "%s"', (start, end, label) => expect(durationLabel(job(start, end))).toBe(label));

  it('uses the span of custom dates', () => {
    const custom: DurationInput = {
      startDate: null,
      endDate: null,
      workingDays: 'CUSTOM',
      customDates: ['2026-12-20', '2026-12-12', '2026-12-13'],
    };
    expect(jobDuration(custom)).toBe('ONE_WEEK'); // 12 → 20 Dec is 9 days
    expect(jobDuration({ ...custom, customDates: ['2026-12-12'] })).toBe('ONE_DAY');
  });
});
