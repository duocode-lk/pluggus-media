import type { AssignmentStatus, AttendanceStatus, JobStatus } from '../../shared/admin';

export type Level = 'green' | 'amber' | 'red';
export interface Coverage {
  confirmed: number;
  needed: number;
  shortBy: number;
  level: Level;
}

export interface Mark {
  status: AttendanceStatus;
  checkIn: string | null;
  checkOut: string | null;
  note: string | null;
  approved: boolean;
  supervisorConfirmed: boolean;
}

export interface ScheduleShift {
  id: string;
  date: string;
  start: string;
  end: string;
  peopleNeeded: number;
  notes: string | null;
  coverage: Coverage;
}

export interface ScheduleRow {
  assignmentId: string;
  status: AssignmentStatus;
  allDays: boolean;
  rate: number;
  role: string | null;
  candidate: { id: string; name: string; phone: string; district: string };
  shiftIds: string[];
  attendance: Record<string, Mark>;
}

export interface Schedule {
  today: string;
  shifts: ScheduleShift[];
  rows: ScheduleRow[];
}

export interface DayShift {
  job: {
    id: string;
    title: string;
    client: string | null;
    district: string;
    siteAddress: string | null;
    status: JobStatus;
  };
  shift: {
    id: string;
    date: string;
    start: string;
    end: string;
    peopleNeeded: number;
    notes: string | null;
  };
  coverage: Coverage;
  people: {
    assignmentId: string;
    status: AssignmentStatus;
    role: string | null;
    candidate: { id: string; name: string; phone: string };
    attendance: Mark | null;
  }[];
  standby: { assignmentId: string; candidate: { id: string; name: string; phone: string } }[];
}

export interface AttendanceDay {
  today: string;
  date: string | null;
  dates: string[];
  shift: DayShift | null;
}

export interface Roster {
  today: string;
  date: string;
  shifts: DayShift[];
}

export interface AssignCandidate {
  id: string;
  name: string;
  phone: string;
  district: string;
  age: number | null;
  rating: number | null;
  reliability: number | null;
  availability: string[];
  languages: string[];
  isPromoter: boolean;
  workedForClient: boolean;
  onJob: AssignmentStatus | null;
  warnings: string[];
}

export interface AssignResult {
  created: { assignmentId: string; candidateId: string; name: string }[];
  skipped: { candidateId: string; name: string; reason: string }[];
  warnings: Record<string, string[]>;
}
