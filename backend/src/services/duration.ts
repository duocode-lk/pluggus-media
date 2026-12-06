import type { JobDuration, WorkingDays } from '../generated/prisma/enums.js';
import { type DateKey, daysBetween } from '../lib/dates.js';

export const DURATION_LABELS: Record<JobDuration, string> = {
  ONE_DAY: 'One day',
  FEW_DAYS: 'A few days',
  ONE_WEEK: 'One week',
  ONE_MONTH: 'One month',
  ONGOING: 'Ongoing',
};

export interface DurationInput {
  startDate: DateKey | null;
  endDate: DateKey | null;
  workingDays: WorkingDays;
  customDates: DateKey[];
}

/**
 * How long a job runs, from the calendar span of its dates (first to last day, inclusive):
 * 1 day → One day; 2–6 → A few days; 7–13 → One week; 14+ → One month; no end date → Ongoing.
 * CUSTOM jobs use their first and last chosen dates.
 */
export function jobDuration(job: DurationInput): JobDuration {
  let first = job.startDate;
  let last = job.endDate;
  if (job.workingDays === 'CUSTOM' && job.customDates.length > 0) {
    const sorted = [...job.customDates].sort();
    first = sorted[0] ?? null;
    last = sorted.at(-1) ?? null;
  }
  if (!first || !last) return 'ONGOING';
  const days = daysBetween(first, last) + 1;
  if (days <= 1) return 'ONE_DAY';
  if (days <= 6) return 'FEW_DAYS';
  if (days <= 13) return 'ONE_WEEK';
  return 'ONE_MONTH';
}

export const durationLabel = (job: DurationInput): string => DURATION_LABELS[jobDuration(job)];
