import type { AssignmentStatus, AttendanceStatus } from '../generated/prisma/enums.js';

export type CoverageStatus = 'FULL' | 'SHORT' | 'OVER';
/** Colour used on the dashboard: green FULL/OVER, amber short by 1–2, red short by 3+. */
export type CoverageLevel = 'green' | 'amber' | 'red';

export interface Coverage {
  confirmed: number;
  needed: number;
  status: CoverageStatus;
  shortBy: number;
  level: CoverageLevel;
}

const COUNTED_ASSIGNMENTS: readonly AssignmentStatus[] = ['CONFIRMED', 'COMPLETED'];
const NOT_COMING: readonly AttendanceStatus[] = ['ABSENT_NOTICE', 'NO_SHOW', 'REPLACED'];

/**
 * Whether a person counts as confirmed for a shift: their assignment is confirmed (or completed)
 * and their attendance for that shift doesn't say they are not there.
 */
export function countsTowardCoverage(
  assignment: AssignmentStatus,
  attendance: AttendanceStatus | null | undefined,
): boolean {
  return (
    COUNTED_ASSIGNMENTS.includes(assignment) && !(attendance && NOT_COMING.includes(attendance))
  );
}

export function coverage(confirmed: number, needed: number): Coverage {
  const status: CoverageStatus =
    confirmed === needed ? 'FULL' : confirmed < needed ? 'SHORT' : 'OVER';
  const shortBy = Math.max(0, needed - confirmed);
  const level: CoverageLevel = shortBy === 0 ? 'green' : shortBy <= 2 ? 'amber' : 'red';
  return { confirmed, needed, status, shortBy, level };
}
