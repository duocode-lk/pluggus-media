import type { JobStatus, MessageStatus, RequestStatus } from '../../shared/admin';
import type { SenderType, ServiceNeed } from '../../shared/constants';

export interface ServiceRequest {
  id: string;
  companyId: string | null;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  need: ServiceNeed;
  roleTitle: string | null;
  positions: number | null;
  startDate: string | null;
  endDate: string | null;
  budgetRange: string | null;
  district: string;
  detail: string | null;
  status: RequestStatus;
  staffNotes: string | null;
  createdAt: string;
  company: { id: string; name: string } | null;
  assignedTo: { id: string; name: string } | null;
  job: { id: string; title: string; status: JobStatus } | null;
}

export interface Message {
  id: string;
  name: string;
  contact: string;
  senderType: SenderType;
  body: string;
  status: MessageStatus;
  createdAt: string;
}
