import { describe, expect, it } from 'vitest';
import {
  type ShiftSlot,
  findClashes,
  fitsAvailability,
  overlaps,
} from '../../src/services/clash.js';
import { countsTowardCoverage, coverage } from '../../src/services/coverage.js';

const slot = (
  id: string,
  date: string,
  start: string,
  end: string,
  jobTitle = 'Job',
): ShiftSlot => ({
  shiftId: id,
  jobId: `job-${id}`,
  jobTitle,
  date,
  start,
  end,
});

describe('overlaps', () => {
  it('detects overlapping times on the same date', () => {
    expect(
      overlaps(
        slot('a', '2026-12-07', '09:00', '17:00'),
        slot('b', '2026-12-07', '16:00', '20:00'),
      ),
    ).toBe(true);
  });
  it('touching shifts do not overlap', () => {
    expect(
      overlaps(
        slot('a', '2026-12-07', '09:00', '13:00'),
        slot('b', '2026-12-07', '13:00', '17:00'),
      ),
    ).toBe(false);
  });
  it('different dates never overlap', () => {
    expect(
      overlaps(
        slot('a', '2026-12-07', '09:00', '17:00'),
        slot('b', '2026-12-08', '09:00', '17:00'),
      ),
    ).toBe(false);
  });
  it('handles overnight shifts on the same date', () => {
    expect(
      overlaps(
        slot('a', '2026-12-07', '22:00', '06:00'),
        slot('b', '2026-12-07', '23:00', '23:30'),
      ),
    ).toBe(true);
  });
});

describe('availability', () => {
  const sat = slot('s', '2026-12-12', '09:00', '17:00');
  const mon = slot('m', '2026-12-07', '09:00', '17:00');
  const monEvening = slot('e', '2026-12-07', '17:30', '21:00');
  it('no stated availability means no warning', () => expect(fitsAvailability(sat, [])).toBe(true));
  it('weekends need WEEKENDS', () => {
    expect(fitsAvailability(sat, ['WEEKDAYS'])).toBe(false);
    expect(fitsAvailability(sat, ['WEEKENDS'])).toBe(true);
  });
  it('weekdays need WEEKDAYS, or EVENINGS for evening shifts', () => {
    expect(fitsAvailability(mon, ['WEEKENDS'])).toBe(false);
    expect(fitsAvailability(mon, ['EVENINGS'])).toBe(false);
    expect(fitsAvailability(monEvening, ['EVENINGS'])).toBe(true);
    expect(fitsAvailability(mon, ['WEEKDAYS'])).toBe(true);
  });
});

describe('findClashes', () => {
  it('reports overlaps with other jobs and availability problems', () => {
    const proposed = [
      slot('p1', '2026-12-07', '10:00', '18:00'),
      slot('p2', '2026-12-12', '10:00', '18:00'),
    ];
    const existing = [slot('x', '2026-12-07', '08:00', '12:00', 'Warehouse packing')];
    const warnings = findClashes(proposed, existing, ['WEEKDAYS']);
    expect(warnings.map((w) => [w.kind, w.date])).toEqual([
      ['OVERLAP', '2026-12-07'],
      ['AVAILABILITY', '2026-12-12'],
    ]);
    expect(warnings[0]?.message).toContain('Warehouse packing');
  });
  it('ignores the same shift (re-saving an assignment)', () => {
    const s = slot('same', '2026-12-07', '10:00', '18:00');
    expect(findClashes([s], [s], [])).toEqual([]);
  });
});

describe('coverage', () => {
  it('FULL, SHORT and OVER with colour levels', () => {
    expect(coverage(4, 4)).toMatchObject({ status: 'FULL', shortBy: 0, level: 'green' });
    expect(coverage(5, 4)).toMatchObject({ status: 'OVER', shortBy: 0, level: 'green' });
    expect(coverage(3, 4)).toMatchObject({ status: 'SHORT', shortBy: 1, level: 'amber' });
    expect(coverage(2, 4)).toMatchObject({ shortBy: 2, level: 'amber' });
    expect(coverage(1, 4)).toMatchObject({ shortBy: 3, level: 'red' });
  });
  it('counts confirmed people who are not marked absent or replaced', () => {
    expect(countsTowardCoverage('CONFIRMED', null)).toBe(true);
    expect(countsTowardCoverage('CONFIRMED', 'LATE')).toBe(true);
    expect(countsTowardCoverage('COMPLETED', 'PRESENT')).toBe(true);
    expect(countsTowardCoverage('OFFERED', null)).toBe(false);
    expect(countsTowardCoverage('STANDBY', null)).toBe(false);
    expect(countsTowardCoverage('CONFIRMED', 'NO_SHOW')).toBe(false);
    expect(countsTowardCoverage('CONFIRMED', 'ABSENT_NOTICE')).toBe(false);
    expect(countsTowardCoverage('CONFIRMED', 'REPLACED')).toBe(false);
  });
});
