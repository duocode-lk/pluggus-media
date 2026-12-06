/**
 * Date helpers. A "date key" is a plain calendar date string "YYYY-MM-DD".
 * Shift and job dates are stored as Postgres DATE, which Prisma returns as a Date at 00:00 UTC.
 * "Today" and day boundaries are always taken in Asia/Colombo (UTC+05:30, no daylight saving).
 */

import { colomboToday } from '../shared/age.js';

export { TIME_ZONE } from '../shared/constants.js';
export { ageOn } from '../shared/age.js';
export type DateKey = string;

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DAY_MS = 86_400_000;

export const isDateKey = (s: string): s is DateKey =>
  DATE_KEY.test(s) && toDateKey(fromDateKey(s)) === s;

/** Today's date in Sri Lanka. */
export const todayKey = (now: Date = new Date()): DateKey => colomboToday(now);

/** Date (as stored for @db.Date) → "YYYY-MM-DD". */
export const toDateKey = (d: Date): DateKey => d.toISOString().slice(0, 10);

/** "YYYY-MM-DD" → Date at 00:00 UTC, the form Prisma expects for @db.Date. */
export const fromDateKey = (key: DateKey): Date => new Date(`${key}T00:00:00.000Z`);

export const addDays = (key: DateKey, days: number): DateKey =>
  toDateKey(new Date(fromDateKey(key).getTime() + days * DAY_MS));

/** Whole days from a to b (b − a). */
export const daysBetween = (a: DateKey, b: DateKey): number =>
  Math.round((fromDateKey(b).getTime() - fromDateKey(a).getTime()) / DAY_MS);

/** 0 = Sunday … 6 = Saturday. */
export const dayOfWeek = (key: DateKey): number => fromDateKey(key).getUTCDay();

export const isWeekend = (key: DateKey): boolean => {
  const d = dayOfWeek(key);
  return d === 0 || d === 6;
};

/** Every date from start to end inclusive. */
export function eachDate(start: DateKey, end: DateKey): DateKey[] {
  const out: DateKey[] = [];
  for (let k = start; k <= end; k = addDays(k, 1)) out.push(k);
  return out;
}

export const isTime = (s: string): boolean => TIME.test(s);

/** "HH:mm" → minutes after midnight. */
export function timeToMinutes(t: string): number {
  const m = TIME.exec(t);
  if (!m) throw new Error(`Invalid time "${t}"`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Length of a shift in hours. An end at or before the start means the shift runs past midnight. */
export function shiftHours(start: string, end: string): number {
  let mins = timeToMinutes(end) - timeToMinutes(start);
  if (mins <= 0) mins += 24 * 60;
  return mins / 60;
}
