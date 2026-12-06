import type { AttendanceStatus, PayBasis } from '../generated/prisma/enums.js';
import { roundMoney } from '../lib/money.js';

/** One marked shift, as the pay and billing rules see it. */
export interface WorkedShift {
  status: AttendanceStatus;
  /** Hours actually worked, if recorded. */
  hoursWorked: number | null;
  /** Scheduled length of the shift in hours. */
  shiftHours: number;
  /** Only approved attendance is paid or billed. */
  approved: boolean;
}

export interface Earnings {
  /** Day units: present/late = 1, left early = hours worked ÷ shift hours. */
  daysWorked: number;
  hoursWorked: number;
  amount: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Day units and hours one approved shift contributes, each rounded to 2 decimals so that the
 * stored totals always multiply out to the stored amount. Absences and replaced shifts give nothing.
 */
function contribution(shift: WorkedShift): { days: number; hours: number } {
  if (!shift.approved) return { days: 0, hours: 0 };
  switch (shift.status) {
    case 'PRESENT':
    case 'LATE':
      return { days: 1, hours: round2(shift.hoursWorked ?? shift.shiftHours) };
    case 'LEFT_EARLY': {
      const hours = round2(Math.max(0, shift.hoursWorked ?? 0));
      const days = shift.shiftHours > 0 ? Math.min(1, round2(hours / shift.shiftHours)) : 0;
      return { days, hours };
    }
    default:
      // ABSENT_NOTICE, NO_SHOW: not worked. REPLACED: the replacement's own attendance counts instead.
      return { days: 0, hours: 0 };
  }
}

/**
 * Money earned for a set of shifts at a rate:
 * - PER_DAY: day units × rate (present and late = a full day; left early = hours ÷ shift hours).
 * - PER_HOUR: hours worked × rate (present/late without recorded hours = the shift's hours).
 * - PER_MONTH and FIXED: rate × day units ÷ scheduled shifts, at most the full rate.
 * Used with the worker's rate for pay and the job's client rate for billing, so the two always agree.
 */
export function computeEarnings(
  basis: PayBasis,
  rate: number,
  shifts: WorkedShift[],
  scheduledShifts: number,
): Earnings {
  let days = 0;
  let hours = 0;
  for (const s of shifts) {
    const c = contribution(s);
    days += c.days;
    hours += c.hours;
  }
  days = round2(days);
  hours = round2(hours);
  let amount: number;
  switch (basis) {
    case 'PER_DAY':
      amount = days * rate;
      break;
    case 'PER_HOUR':
      amount = hours * rate;
      break;
    case 'PER_MONTH':
    case 'FIXED':
      amount = scheduledShifts > 0 ? rate * Math.min(1, days / scheduledShifts) : 0;
      break;
  }
  return { daysWorked: days, hoursWorked: hours, amount: roundMoney(amount) };
}

/** Pay owed to a worker for one assignment. */
export const computePay = computeEarnings;

/** Amount to bill the client for one assignment; null when the job has no client rate. */
export function computeBilling(
  basis: PayBasis,
  clientRate: number | null,
  shifts: WorkedShift[],
  scheduledShifts: number,
): Earnings | null {
  return clientRate === null ? null : computeEarnings(basis, clientRate, shifts, scheduledShifts);
}
