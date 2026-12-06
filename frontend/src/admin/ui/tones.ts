import type {
  ApplicationStatus,
  AssignmentStatus,
  AttendanceStatus,
  CandidateStatus,
  JobStatus,
  MessageStatus,
  PayStatus,
  RequestStatus,
} from '../../shared/admin';

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'grey' | 'violet';

export const JOB_TONE: Record<JobStatus, Tone> = {
  DRAFT: 'grey',
  OPEN: 'green',
  CLOSED: 'amber',
  FILLED: 'blue',
  COMPLETED: 'violet',
};
export const APPLICATION_TONE: Record<ApplicationStatus, Tone> = {
  NEW: 'blue',
  CONTACTED: 'amber',
  SHORTLISTED: 'violet',
  INTERVIEW: 'violet',
  PLACED: 'green',
  REJECTED: 'red',
  WITHDRAWN: 'grey',
};
export const REQUEST_TONE: Record<RequestStatus, Tone> = {
  NEW: 'blue',
  CONTACTED: 'amber',
  QUOTED: 'violet',
  WON: 'green',
  LOST: 'grey',
};
export const MESSAGE_TONE: Record<MessageStatus, Tone> = {
  NEW: 'blue',
  REPLIED: 'green',
  CLOSED: 'grey',
};
export const CANDIDATE_TONE: Record<CandidateStatus, Tone> = {
  ACTIVE: 'green',
  INACTIVE: 'grey',
  BLACKLISTED: 'red',
};
export const ASSIGNMENT_TONE: Record<AssignmentStatus, Tone> = {
  OFFERED: 'blue',
  CONFIRMED: 'green',
  DECLINED: 'grey',
  STANDBY: 'amber',
  REPLACED: 'grey',
  CANCELLED: 'red',
  COMPLETED: 'violet',
};
export const ATTENDANCE_TONE: Record<AttendanceStatus, Tone> = {
  PRESENT: 'green',
  LATE: 'amber',
  LEFT_EARLY: 'amber',
  ABSENT_NOTICE: 'grey',
  NO_SHOW: 'red',
  REPLACED: 'grey',
};
export const PAY_TONE: Record<PayStatus, Tone> = {
  PENDING: 'amber',
  APPROVED: 'blue',
  PAID: 'green',
};
