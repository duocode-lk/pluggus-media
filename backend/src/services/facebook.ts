import { env } from '../config/env.js';
import { formatLKR } from '../lib/money.js';
import { logger } from '../lib/logger.js';
import {
  DURATIONS,
  JOB_TYPES,
  PAY_SUFFIX,
  type Duration,
  type JobType,
  type PayBasis,
} from '../shared/constants.js';

export interface FacebookJob {
  slug: string;
  title: string;
  type: JobType;
  district: string;
  duration: Duration;
  payBasis: PayBasis;
  payRate: number;
  closingDate: string | null;
}

/** The text of a Facebook Page post for a job, with a link that previews nicely. */
export function facebookPostText(job: FacebookJob, shareUrl: string): string {
  return [
    `📢 ${job.title} (${job.district})`,
    `${JOB_TYPES[job.type]} · ${DURATIONS[job.duration]} · ${formatLKR(job.payRate)} ${PAY_SUFFIX[job.payBasis]}`,
    job.closingDate ? `Apply by ${job.closingDate}.` : 'Apply now.',
    `Details and apply: ${shareUrl}`,
  ].join('\n');
}

export interface PostResult {
  status: 'STUB_LOGGED' | 'POSTED' | 'FAILED';
  externalId?: string;
  error?: string;
}

/**
 * Posts to the Facebook Page. With FACEBOOK_ENABLED=false (the demo) it only logs the text.
 * A real Pages API call replaces the enabled branch later.
 */
export function postToFacebook(text: string): Promise<PostResult> {
  if (!env.FACEBOOK_ENABLED) {
    logger.info({ text }, 'Facebook stub: would post this to the Page');
    return Promise.resolve({ status: 'STUB_LOGGED' });
  }
  return Promise.resolve({
    status: 'FAILED',
    error: 'The Facebook Pages API is not connected yet.',
  });
}
