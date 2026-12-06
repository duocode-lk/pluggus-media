import type { ApplicationStatus, CandidateStatus, JobStatus, Source } from '../../shared/admin';

export interface ApplicationRow {
  id: string;
  status: ApplicationStatus;
  message: string | null;
  source: Source;
  createdAt: string;
  candidate: {
    id: string;
    name: string;
    phone: string;
    district: string;
    isPromoter: boolean;
    status: CandidateStatus;
    hasCv: boolean;
  };
  job: { id: string; title: string; slug: string; status: JobStatus };
  assignedTo: { id: string; name: string } | null;
}
