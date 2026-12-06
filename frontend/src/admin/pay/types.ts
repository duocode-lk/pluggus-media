import type { PayStatus } from '../../shared/admin';
import type { PayBasis } from '../../shared/constants';

export interface Earnings {
  daysWorked: number;
  hoursWorked: number;
  amount: number;
}
export interface PayRow {
  assignmentId: string;
  candidate: { id: string; name: string; phone: string };
  assignmentStatus: string;
  rate: number;
  waiting: number;
  days: number;
  hours: number;
  amount: number;
  billing: Earnings | null;
  line: {
    id: string;
    status: PayStatus;
    approvedBy: string | null;
    approvedAt: string | null;
    paidAt: string | null;
    reference: string | null;
  } | null;
}
export interface JobPay {
  job: {
    id: string;
    title: string;
    payBasis: PayBasis;
    payRate: number;
    clientRate: number | null;
    client: string | null;
  };
  rows: PayRow[];
  totals: {
    pay: number;
    pending: number;
    approved: number;
    paid: number;
    billable: number | null;
    billableDays: number;
    billableHours: number;
    waiting: number;
  };
}
