import { formatLKR, shortDate, timeRange } from '../../lib/format';
import { PAY_SUFFIX } from '../../shared/constants';
import type { PayBasis } from '../../shared/constants';

export interface OfferJob {
  title: string;
  district: string;
  siteAddress: string | null;
  payBasis: PayBasis;
}

/** "12 Dec, 13 Dec and 3 more" — the first few dates, so the message stays short. */
export function datesText(dates: string[]): string {
  if (dates.length === 0) return 'dates to be confirmed';
  const shown = dates.slice(0, 3).map(shortDate);
  const rest = dates.length - shown.length;
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`;
  return shown.length > 1
    ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1) ?? ''}`
    : (shown[0] ?? '');
}

/** WhatsApp text offering someone work (or a standby place) on a job. */
export function offerMessage(
  job: OfferJob,
  person: { name: string; rate: number; standby: boolean },
  shifts: { date: string; start: string; end: string }[],
): string {
  const first = person.name.split(' ')[0] ?? person.name;
  const time = shifts[0] ? timeRange(shifts[0].start, shifts[0].end) : null;
  return [
    `Hi ${first}, this is Pluggus Media.`,
    person.standby
      ? `We'd like you on standby for: ${job.title}.`
      : `We have work for you: ${job.title}.`,
    `Dates: ${datesText(shifts.map((s) => s.date))}`,
    ...(time ? [`Time: ${time}`] : []),
    `Pay: ${formatLKR(person.rate)} ${PAY_SUFFIX[job.payBasis]}`,
    `Place: ${job.siteAddress ?? job.district}`,
    'Please reply YES to accept or NO if you can’t make it.',
  ].join('\n');
}
