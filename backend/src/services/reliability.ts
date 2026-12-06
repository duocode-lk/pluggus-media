import type { AttendanceStatus } from '../generated/prisma/enums.js';

/** A score is shown only once someone has at least this many marked shifts. */
export const RELIABILITY_MIN_SHIFTS = 3;

const WEIGHTS: Partial<Record<AttendanceStatus, number>> = {
  PRESENT: 1,
  LATE: 0.8,
  LEFT_EARLY: 0.8,
};

export interface Reliability {
  /** 0–100, or null when there are fewer than RELIABILITY_MIN_SHIFTS marked shifts. */
  percent: number | null;
  marked: number;
}

/**
 * (present + 0.8 × late + 0.8 × left early) ÷ (all marked shifts except absent with notice).
 * No-shows and replaced shifts count against the score; giving notice does not.
 */
export function reliability(statuses: AttendanceStatus[]): Reliability {
  const marked = statuses.length;
  const counted = statuses.filter((s) => s !== 'ABSENT_NOTICE');
  if (marked < RELIABILITY_MIN_SHIFTS || counted.length === 0) return { percent: null, marked };
  const points = counted.reduce((sum, s) => sum + (WEIGHTS[s] ?? 0), 0);
  return { percent: Math.round((points / counted.length) * 100), marked };
}
