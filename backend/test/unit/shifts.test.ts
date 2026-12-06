import { describe, expect, it } from 'vitest';
import { addDays } from '../../src/lib/dates.js';
import {
  type ExistingShift,
  ONGOING_HORIZON_DAYS,
  type ShiftPlanJob,
  planShiftSync,
  workingDates,
} from '../../src/services/shifts.js';

const TODAY = '2026-12-06'; // a Sunday

const base: ShiftPlanJob = {
  type: 'PROMOTION',
  startDate: '2026-12-07', // Monday
  endDate: '2026-12-13', // Sunday
  workingDays: 'EVERY_DAY',
  customDates: [],
  shiftStart: '10:00',
  shiftEnd: '18:00',
  peoplePerDay: 4,
};

const existingFrom = (dates: string[], extra: Partial<ExistingShift> = {}): ExistingShift[] =>
  dates.map((date) => ({
    id: `s-${date}`,
    date,
    start: '10:00',
    end: '18:00',
    peopleNeeded: 4,
    hasAttendance: false,
    ...extra,
  }));

describe('workingDates', () => {
  it('EVERY_DAY gives every date inclusive', () => {
    expect(workingDates(base, TODAY)).toHaveLength(7);
  });
  it('WEEKDAYS skips Saturday and Sunday', () => {
    expect(workingDates({ ...base, workingDays: 'WEEKDAYS' }, TODAY)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
    ]);
  });
  it('WEEKENDS keeps only Saturday and Sunday', () => {
    expect(workingDates({ ...base, workingDays: 'WEEKENDS' }, TODAY)).toEqual([
      '2026-12-12',
      '2026-12-13',
    ]);
  });
  it('CUSTOM uses the chosen dates, sorted and without duplicates', () => {
    const job = {
      ...base,
      workingDays: 'CUSTOM' as const,
      customDates: ['2026-12-20', '2026-12-08', '2026-12-20'],
    };
    expect(workingDates(job, TODAY)).toEqual(['2026-12-08', '2026-12-20']);
  });
  it('a one-day job has one date', () => {
    expect(workingDates({ ...base, endDate: base.startDate }, TODAY)).toEqual(['2026-12-07']);
  });
  it('permanent jobs and jobs without a start date have no shifts', () => {
    expect(workingDates({ ...base, type: 'PERMANENT' }, TODAY)).toEqual([]);
    expect(workingDates({ ...base, startDate: null }, TODAY)).toEqual([]);
  });
  it('an end before the start gives nothing', () => {
    expect(workingDates({ ...base, endDate: '2026-12-01' }, TODAY)).toEqual([]);
  });
  it('ongoing jobs run to a rolling horizon from today', () => {
    const dates = workingDates({ ...base, startDate: '2026-11-01', endDate: null }, TODAY);
    expect(dates[0]).toBe('2026-11-01');
    expect(dates.at(-1)).toBe(addDays(TODAY, ONGOING_HORIZON_DAYS));
  });
  it('ongoing horizon never shrinks below existing shifts', () => {
    const dates = workingDates({ ...base, endDate: null }, TODAY, '2027-06-01');
    expect(dates.at(-1)).toBe('2027-06-01');
  });
});

describe('planShiftSync', () => {
  it('creates one shift per working date for a new job', () => {
    const plan = planShiftSync(null, base, [], TODAY);
    expect(plan.create).toHaveLength(7);
    expect(plan.create[0]).toEqual({
      date: '2026-12-07',
      start: '10:00',
      end: '18:00',
      peopleNeeded: 4,
    });
    expect(plan.remove).toEqual([]);
    expect(plan.locked).toEqual([]);
  });

  it('uses default times and head count when the job has none', () => {
    const plan = planShiftSync(
      null,
      { ...base, shiftStart: null, shiftEnd: null, peoplePerDay: null },
      [],
      TODAY,
    );
    expect(plan.create[0]).toMatchObject({ start: '09:00', end: '17:00', peopleNeeded: 1 });
  });

  it('is a no-op when nothing changed', () => {
    const existing = existingFrom(workingDates(base, TODAY));
    expect(planShiftSync(base, base, existing, TODAY)).toEqual({
      create: [],
      remove: [],
      update: [],
      locked: [],
    });
  });

  it('adds and removes shifts when the dates move', () => {
    const existing = existingFrom(workingDates(base, TODAY));
    const moved = { ...base, startDate: '2026-12-09', endDate: '2026-12-15' };
    const plan = planShiftSync(base, moved, existing, TODAY);
    expect(plan.create.map((c) => c.date)).toEqual(['2026-12-14', '2026-12-15']);
    expect(plan.remove).toEqual(['s-2026-12-07', 's-2026-12-08']);
    expect(plan.locked).toEqual([]);
  });

  it('never removes a shift that has attendance: reports the locked dates', () => {
    const existing = existingFrom(workingDates(base, TODAY)).map((s) =>
      s.date === '2026-12-07' ? { ...s, hasAttendance: true } : s,
    );
    const plan = planShiftSync(base, { ...base, startDate: '2026-12-09' }, existing, TODAY);
    expect(plan.locked).toEqual(['2026-12-07']);
    expect(plan.remove).toEqual(['s-2026-12-08']);
  });

  it('switching pattern removes days that no longer apply', () => {
    const existing = existingFrom(workingDates(base, TODAY));
    const plan = planShiftSync(base, { ...base, workingDays: 'WEEKENDS' }, existing, TODAY);
    expect(plan.remove).toHaveLength(5);
    expect(plan.create).toEqual([]);
  });

  it('turning a job permanent removes all its shifts', () => {
    const existing = existingFrom(workingDates(base, TODAY));
    expect(
      planShiftSync(base, { ...base, type: 'PERMANENT' }, existing, TODAY).remove,
    ).toHaveLength(7);
  });

  it('pushes new times and head count to future, untouched shifts only', () => {
    const existing = [
      ...existingFrom(['2026-12-05']), // past
      ...existingFrom(['2026-12-07']), // future, untouched → updated
      ...existingFrom(['2026-12-08'], { peopleNeeded: 6 }), // edited by hand → kept
      ...existingFrom(['2026-12-09'], { hasAttendance: true }), // has attendance → kept
    ];
    const job = { ...base, startDate: '2026-12-05', endDate: '2026-12-09' };
    const plan = planShiftSync(
      job,
      { ...job, shiftStart: '08:00', peoplePerDay: 5 },
      existing,
      TODAY,
    );
    expect(plan.update).toEqual([
      { id: 's-2026-12-07', start: '08:00', end: '18:00', peopleNeeded: 5 },
    ]);
    expect(plan.create).toEqual([
      { date: '2026-12-06', start: '08:00', end: '18:00', peopleNeeded: 5 },
    ]);
  });
});
