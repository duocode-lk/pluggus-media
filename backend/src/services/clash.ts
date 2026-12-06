import type { Availability } from '../generated/prisma/enums.js';
import { type DateKey, isWeekend, timeToMinutes } from '../lib/dates.js';
import { shortDate } from './shifts.js';

export interface ShiftSlot {
  shiftId: string;
  jobId: string;
  jobTitle: string;
  date: DateKey;
  start: string;
  end: string;
}

export type ClashWarning =
  | { kind: 'OVERLAP'; date: DateKey; shift: ShiftSlot; other: ShiftSlot; message: string }
  | { kind: 'AVAILABILITY'; date: DateKey; shift: ShiftSlot; message: string };

/** Evening shifts start at or after 17:00. */
export const EVENING_FROM = 17 * 60;

/** [start, end) in minutes on the shift's own date; an end at or before the start runs past midnight. */
function interval(slot: ShiftSlot): [number, number] {
  const s = timeToMinutes(slot.start);
  let e = timeToMinutes(slot.end);
  if (e <= s) e += 24 * 60;
  return [s, e];
}

export function overlaps(a: ShiftSlot, b: ShiftSlot): boolean {
  if (a.date !== b.date) return false;
  const [as, ae] = interval(a);
  const [bs, be] = interval(b);
  return as < be && bs < ae;
}

/**
 * Whether a shift fits what the person said they can do. No stated availability → no warning.
 * Saturdays and Sundays need WEEKENDS. Weekdays need WEEKDAYS, or EVENINGS when the shift starts
 * at 17:00 or later. (Public holidays are not known to the system, so HOLIDAYS is not checked.)
 */
export function fitsAvailability(slot: ShiftSlot, availability: Availability[]): boolean {
  if (availability.length === 0) return true;
  if (isWeekend(slot.date)) return availability.includes('WEEKENDS');
  if (availability.includes('WEEKDAYS')) return true;
  return availability.includes('EVENINGS') && timeToMinutes(slot.start) >= EVENING_FROM;
}

/**
 * Warnings for giving someone `proposed` shifts, given the shifts they already work.
 * Warnings never block: staff decide.
 */
export function findClashes(
  proposed: ShiftSlot[],
  existing: ShiftSlot[],
  availability: Availability[],
): ClashWarning[] {
  const warnings: ClashWarning[] = [];
  for (const shift of proposed) {
    for (const other of existing) {
      if (other.shiftId === shift.shiftId) continue;
      if (overlaps(shift, other)) {
        warnings.push({
          kind: 'OVERLAP',
          date: shift.date,
          shift,
          other,
          message: `Already working "${other.jobTitle}" ${other.start}–${other.end} on ${shortDate(shift.date)}`,
        });
      }
    }
    if (!fitsAvailability(shift, availability)) {
      warnings.push({
        kind: 'AVAILABILITY',
        date: shift.date,
        shift,
        message: `${shortDate(shift.date)} ${shift.start}–${shift.end} is outside their stated availability`,
      });
    }
  }
  return warnings;
}
