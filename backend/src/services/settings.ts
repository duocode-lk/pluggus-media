import { z } from 'zod';
import type { Db } from './db-types.js';

/** Settings anyone may read: contact details, social links and the privacy notice. */
export const PUBLIC_SETTING_KEYS = ['contact', 'social', 'privacyNotice'] as const;

export const contactSetting = z.object({
  phone: z.string(),
  /** Line for job vacancy questions, shown on the job board and job pages. */
  jobsPhone: z.string().default(''),
  whatsapp: z.string(),
  email: z.string(),
  officeHours: z.string(),
  address: z.string(),
});
export const socialSetting = z.object({
  facebook: z.string().optional(),
  instagram: z.string().optional(),
  tiktok: z.string().optional(),
  linkedin: z.string().optional(),
});
export const privacySetting = z.object({ updated: z.string(), text: z.string() });

export const publicSettings = z.object({
  contact: contactSetting,
  social: socialSetting,
  privacyNotice: privacySetting,
});
export type PublicSettings = z.infer<typeof publicSettings>;

const FALLBACK: PublicSettings = {
  contact: {
    phone: '',
    jobsPhone: '',
    whatsapp: '',
    email: '',
    officeHours: '',
    address: 'Sri Lanka',
  },
  social: {},
  privacyNotice: { updated: '', text: 'The privacy notice has not been published yet.' },
};

export async function getPublicSettings(db: Db): Promise<PublicSettings> {
  const rows = await db.setting.findMany({ where: { key: { in: [...PUBLIC_SETTING_KEYS] } } });
  const raw = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    contact: contactSetting.catch(FALLBACK.contact).parse(raw.contact),
    social: socialSetting.catch(FALLBACK.social).parse(raw.social),
    privacyNotice: privacySetting.catch(FALLBACK.privacyNotice).parse(raw.privacyNotice),
  };
}

const facebookPageSetting = z.object({ pageId: z.string(), pageName: z.string() });
const payDefaultsSetting = z.object({
  PER_DAY: z.number(),
  PER_HOUR: z.number(),
  PER_MONTH: z.number(),
  clientMarkupPercent: z.number(),
});

/** Every setting for the dashboard, with safe defaults for any that are missing. */
export async function getAllSettings(db: Db) {
  const [pub, rows] = await Promise.all([
    getPublicSettings(db),
    db.setting.findMany({ where: { key: { in: ['facebookPage', 'payDefaults'] } } }),
  ]);
  const raw = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    ...pub,
    social: {
      facebook: pub.social.facebook ?? '',
      instagram: pub.social.instagram ?? '',
      tiktok: pub.social.tiktok ?? '',
      linkedin: pub.social.linkedin ?? '',
    },
    facebookPage: facebookPageSetting.catch({ pageId: '', pageName: '' }).parse(raw.facebookPage),
    payDefaults: payDefaultsSetting
      .catch({ PER_DAY: 0, PER_HOUR: 0, PER_MONTH: 0, clientMarkupPercent: 0 })
      .parse(raw.payDefaults),
  };
}
