import type { ApplicationStatus, JobStatus } from '../../shared/admin';
import type { Duration, JobType, PayBasis, WorkingDays } from '../../shared/constants';

export interface AdminJob {
  id: string;
  slug: string;
  title: string;
  type: JobType;
  status: JobStatus;
  description: string;
  requirements: string | null;
  district: string;
  siteAddress: string | null;
  startDate: string | null;
  endDate: string | null;
  workingDays: WorkingDays;
  duration: Duration;
  customDates: string[];
  shiftStart: string | null;
  shiftEnd: string | null;
  peoplePerDay: number | null;
  payBasis: PayBasis;
  payRate: number;
  clientRate: number | null;
  closingDate: string | null;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  company: { id: string; name: string; industry: string | null } | null;
  owner: { id: string; name: string } | null;
  createdBy: { id: string; name: string } | null;
  counts: { applications: number; shifts: number; assignments: number };
}

export interface AdminJobRow extends AdminJob {
  newApplications: number;
}

export interface JobDetail {
  job: AdminJob;
  facebookPosts: {
    id: string;
    text: string;
    status: string;
    error: string | null;
    createdAt: string;
  }[];
  fromRequests: { id: string; companyName: string; need: string }[];
  coverage: {
    shiftId: string;
    date: string;
    start: string;
    end: string;
    confirmed: number;
    needed: number;
    shortBy: number;
    level: 'green' | 'amber' | 'red';
  }[];
  placed: number;
  applications: Partial<Record<ApplicationStatus, number>>;
}
