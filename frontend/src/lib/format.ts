import { DURATIONS, JOB_TYPES, PAY_SUFFIX, type PayBasis } from '../shared/constants';
import type { PublicJob } from './types';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "LKR 3,500" (whole) or "LKR 3,500.50". */
export function formatLKR(amount: number): string {
  const whole = Math.round(amount * 100) % 100 === 0;
  return `LKR ${amount.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export const payLabel = (job: { payRate: number; payBasis: PayBasis }) =>
  `${formatLKR(job.payRate)} ${PAY_SUFFIX[job.payBasis]}`;

export const typeLabel = (job: Pick<PublicJob, 'type'>) => JOB_TYPES[job.type];
export const durationLabel = (job: Pick<PublicJob, 'duration'>) => DURATIONS[job.duration];

/** Parts of a "YYYY-MM-DD" date, read as a calendar date (no time zone shifts). */
function parts(key: string) {
  const d = new Date(`${key}T00:00:00Z`);
  return {
    dow: DAYS[d.getUTCDay()] ?? '',
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()] ?? '',
    year: d.getUTCFullYear(),
  };
}

/** "Sat 12 Dec" */
export function shortDate(key: string): string {
  const p = parts(key);
  return `${p.dow} ${p.day} ${p.month}`;
}

/** "12 December 2026" */
export function longDate(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "Sat 12 – Sun 13 Dec", "28 Dec – 3 Jan", or one date. */
export function dateRange(start: string, end: string | null): string {
  if (!end || end === start) return shortDate(start);
  const a = parts(start);
  const b = parts(end);
  if (a.month === b.month && a.year === b.year)
    return `${a.dow} ${a.day} – ${b.dow} ${b.day} ${b.month}`;
  return `${a.day} ${a.month} – ${b.day} ${b.month}`;
}

/** "10 am", "5:30 pm" */
export function time12(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m ? `${hour}:${String(m).padStart(2, '0')} ${suffix}` : `${hour} ${suffix}`;
}

export const timeRange = (start: string | null, end: string | null) =>
  start && end ? `${time12(start)} – ${time12(end)}` : null;

/** One line describing when a job happens, e.g. "Weekends, 22 Nov – 21 Dec · 9 am – 5 pm". */
export function whenLabel(job: PublicJob): string {
  const hours = timeRange(job.shiftStart, job.shiftEnd);
  let dates: string | null = null;
  if (job.type === 'PERMANENT') {
    dates = job.workingDays === 'WEEKDAYS' ? 'Full-time, Mon – Fri' : 'Full-time';
  } else if (job.workingDays === 'CUSTOM' && job.customDates.length > 0) {
    const sorted = [...job.customDates].sort();
    dates =
      sorted.length <= 3
        ? `${sorted.map((d) => parts(d).day).join(', ')} ${parts(sorted.at(-1) ?? '').month}`.replace(
            /, (\d+) (\w+)$/,
            ' & $1 $2',
          )
        : `${sorted.length} dates from ${shortDate(sorted[0] ?? '')}`;
  } else if (job.startDate) {
    const pattern =
      job.workingDays === 'WEEKDAYS'
        ? 'Weekdays'
        : job.workingDays === 'WEEKENDS'
          ? 'Weekends'
          : null;
    // With a day pattern, leave out day names: "Weekends, from 22 Nov".
    const day = (key: string) =>
      pattern ? `${parts(key).day} ${parts(key).month}` : shortDate(key);
    const range = job.endDate
      ? pattern
        ? `${day(job.startDate)} – ${day(job.endDate)}`
        : dateRange(job.startDate, job.endDate)
      : `${pattern ? 'from' : 'From'} ${day(job.startDate)}`;
    dates = pattern ? `${pattern}, ${range}` : range;
  }
  return [dates, hours].filter(Boolean).join(' · ') || 'Flexible';
}

/** "+94771234567" → "+94 77 123 4567" */
export function formatPhone(e164: string): string {
  const m = /^\+94(\d{2})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+94 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

/** "6 Dec 2026, 2:15 pm" in Colombo time, for timestamps. */
export function dateTime(iso: string): string {
  return new Date(iso)
    .toLocaleString('en-GB', {
      timeZone: 'Asia/Colombo',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\s?([ap])m$/i, ' $1m');
}
