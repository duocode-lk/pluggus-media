import { DURATIONS, type Duration, type WorkingDays } from './constants.js';

export const DURATION_LABELS = DURATIONS;

export interface DurationInput {
  startDate: string | null;
  endDate: string | null;
  workingDays: WorkingDays;
  customDates: string[];
}

const dayNumber = (key: string) => Date.parse(`${key}T00:00:00Z`) / 86_400_000;

/**
 * How long a job runs, from the calendar span of its dates (first to last day, inclusive):
 * 1 day → One day; 2–6 → A few days; 7–13 → One week; 14+ → One month; no end date → Ongoing.
 * CUSTOM jobs use their first and last chosen dates.
 */
export function jobDuration(job: DurationInput): Duration {
  let first = job.startDate;
  let last = job.endDate;
  if (job.workingDays === 'CUSTOM' && job.customDates.length > 0) {
    const sorted = [...job.customDates].sort();
    first = sorted[0] ?? null;
    last = sorted.at(-1) ?? null;
  }
  if (!first || !last) return 'ONGOING';
  const days = dayNumber(last) - dayNumber(first) + 1;
  if (days <= 1) return 'ONE_DAY';
  if (days <= 6) return 'FEW_DAYS';
  if (days <= 13) return 'ONE_WEEK';
  return 'ONE_MONTH';
}

export const durationLabel = (job: DurationInput): string => DURATION_LABELS[jobDuration(job)];
