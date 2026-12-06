export type CoverageLevel = 'green' | 'amber' | 'red';

export interface TodayJob {
  jobId: string;
  title: string;
  slug: string;
  client: string | null;
  district: string;
  site: string | null;
  start: string;
  end: string;
  confirmed: number;
  needed: number;
  shortBy: number;
  level: CoverageLevel;
}

export interface ChartPoint {
  date: string;
  applications: number;
  placements: number;
}

export interface Overview {
  today: string;
  counts: {
    newApplications: number;
    newRegistrations: number;
    newRequests: number;
    newMessages: number;
    openJobs: number;
    todayConfirmed: number;
    todayNeeded: number;
    shortShiftsNext7Days: number;
    awaitingApproval: number;
  };
  todayJobs: TodayJob[];
  chart: ChartPoint[];
}
