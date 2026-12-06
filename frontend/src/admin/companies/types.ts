import type { CompanyKind, JobStatus, RequestStatus } from '../../shared/admin';
import type { JobType, ServiceNeed } from '../../shared/constants';

export interface CompanyRow {
  id: string;
  name: string;
  kind: CompanyKind;
  industry: string | null;
  district: string | null;
  mainContact: { name: string; phone: string } | null;
  jobs: number;
  openJobs: number;
  requests: number;
}

export interface Company {
  id: string;
  name: string;
  kind: CompanyKind;
  industry: string | null;
  address: string | null;
  district: string | null;
  billingNotes: string | null;
  createdAt: string;
}

export interface Contact {
  id: string;
  name: string;
  role: string | null;
  phone: string;
  email: string;
}

export interface CompanyDetail {
  company: Company;
  contacts: Contact[];
  jobs: {
    id: string;
    title: string;
    status: JobStatus;
    type: JobType;
    startDate: string | null;
    endDate: string | null;
    peoplePerDay: number | null;
  }[];
  requests: { id: string; need: ServiceNeed; status: RequestStatus; createdAt: string }[];
  totals: { jobs: number; placed: number; staffPay: number };
}
