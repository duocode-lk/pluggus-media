import type {
  ApplicationStatus,
  AssignmentStatus,
  AttendanceStatus,
  CandidateStatus,
  JobStatus,
  PayStatus,
  Source,
} from '../../shared/admin';
import type { Availability, Gender, Interest, Language } from '../../shared/constants';

export interface CandidateRow {
  id: string;
  name: string;
  phone: string;
  district: string;
  status: CandidateStatus;
  source: Source;
  rating: number | null;
  isPromoter: boolean;
  isJobSeeker: boolean;
  interests: Interest[];
  availability: Availability[];
  createdAt: string;
  reliability: number | null;
}

export interface AdminCandidate {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  dateOfBirth: string | null;
  age: number | null;
  gender: Gender | null;
  district: string;
  address: string | null;
  nicLast4: string | null;
  languages: Language[];
  availability: Availability[];
  interests: Interest[];
  experience: string | null;
  heightCm: number | null;
  hasPhoto: boolean;
  hasCv: boolean;
  isJobSeeker: boolean;
  isPromoter: boolean;
  whatsappOptIn: boolean;
  consentAt: string;
  source: Source;
  status: CandidateStatus;
  statusReason: string | null;
  rating: number | null;
  anonymisedAt: string | null;
  createdAt: string;
  deletedAt: string | null;
}

export interface CandidateDetail {
  candidate: AdminCandidate;
  mergedInto: { id: string; name: string } | null;
  mergedFrom: { id: string; name: string; phone: string }[];
  reliability: { percent: number | null; marked: number };
  earnings: { total: number; paid: number; approved: number; pending: number };
  notes: { id: string; body: string; by: string; createdAt: string }[];
  applications: {
    id: string;
    status: ApplicationStatus;
    message: string | null;
    createdAt: string;
    job: { id: string; title: string; status: JobStatus };
  }[];
  assignments: {
    id: string;
    status: AssignmentStatus;
    rate: number;
    allDays: boolean;
    days: number;
    offeredAt: string;
    job: { id: string; title: string; client: string | null };
    pay: { amount: number; status: PayStatus; daysWorked: number | null } | null;
  }[];
  attendance: {
    id: string;
    date: string;
    start: string;
    end: string;
    job: { id: string; title: string };
    status: AttendanceStatus;
    checkIn: string | null;
    checkOut: string | null;
    note: string | null;
    approved: boolean;
  }[];
}
