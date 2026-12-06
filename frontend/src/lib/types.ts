import type { Duration, JobType, PayBasis, WorkingDays } from '../shared/constants';

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface PublicJob {
  slug: string;
  title: string;
  type: JobType;
  district: string;
  duration: Duration;
  payBasis: PayBasis;
  payRate: number;
  startDate: string | null;
  endDate: string | null;
  workingDays: WorkingDays;
  customDates: string[];
  shiftStart: string | null;
  shiftEnd: string | null;
  closingDate: string | null;
  isFeatured: boolean;
  publishedAt: string | null;
  companyLabel: string | null;
  acceptingApplications: boolean;
}

export interface PublicJobDetail extends PublicJob {
  description: string;
  requirements: string | null;
}

export interface PublicSettings {
  contact: {
    phone: string;
    jobsPhone: string;
    whatsapp: string;
    email: string;
    officeHours: string;
    address: string;
  };
  social: { facebook?: string; instagram?: string; tiktok?: string; linkedin?: string };
  privacyNotice: { updated: string; text: string };
}
