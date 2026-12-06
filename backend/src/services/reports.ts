import type { AttendanceStatus } from '../generated/prisma/enums.js';
import { addDays, fromDateKey, shiftHours, toDateKey } from '../lib/dates.js';
import { roundMoney } from '../lib/money.js';
import { colomboToday } from '../shared/age.js';
import { JOB_TYPES } from '../shared/constants.js';
import { REPORTS, type ReportKind, SOURCES } from '../shared/admin.js';
import type { Db } from './db-types.js';
import { type WorkedShift, computeEarnings } from './earnings.js';

export type { ReportKind } from '../shared/admin.js';

export type ColumnKind = 'text' | 'int' | 'num' | 'money' | 'percent' | 'date';
export interface Column {
  key: string;
  label: string;
  kind: ColumnKind;
}
export type Value = string | number | null;
export type Row = Record<string, Value>;
export interface Report {
  kind: ReportKind;
  title: string;
  from: string;
  to: string;
  columns: Column[];
  rows: Row[];
  totals: Row | null;
  /** How the figures are counted, shown under the table. */
  note: string;
}

export interface Scope {
  from: string;
  to: string;
  /** Set for coordinators: only jobs they are in charge of. */
  ownerId: string | null;
}

const col = (key: string, label: string, kind: ColumnKind = 'text'): Column => ({
  key,
  label,
  kind,
});
const startOf = (key: string) => new Date(`${key}T00:00:00+05:30`);
const sumOf = (rows: Row[], key: string) =>
  roundMoney(rows.reduce((n, r) => n + (typeof r[key] === 'number' ? r[key] : 0), 0));
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : null);

function totalsRow(columns: Column[], rows: Row[], label = 'Total'): Row | null {
  if (rows.length === 0) return null;
  const t: Row = { [columns[0]?.key ?? 'label']: label };
  for (const c of columns.slice(1)) {
    if (c.kind === 'int' || c.kind === 'num' || c.kind === 'money') t[c.key] = sumOf(rows, c.key);
  }
  return t;
}

/** Timestamps within the period (Colombo days, inclusive). */
const inPeriod = (s: Scope) => ({ gte: startOf(s.from), lt: startOf(addDays(s.to, 1)) });
const jobScope = (s: Scope) => ({ deletedAt: null, ...(s.ownerId && { ownerId: s.ownerId }) });

/** Every attendance mark on a shift in the period, with what the reports need. */
function marksInPeriod(db: Db, s: Scope) {
  return db.attendance.findMany({
    where: {
      shift: { date: { gte: fromDateKey(s.from), lte: fromDateKey(s.to) } },
      assignment: { job: jobScope(s) },
    },
    include: {
      shift: { select: { date: true, start: true, end: true } },
      assignment: {
        select: {
          id: true,
          rate: true,
          allDays: true,
          _count: { select: { days: true } },
          candidate: { select: { id: true, name: true, phone: true, district: true } },
          job: {
            select: {
              id: true,
              title: true,
              payBasis: true,
              clientRate: true,
              company: { select: { id: true, name: true } },
              _count: { select: { shifts: true } },
            },
          },
        },
      },
    },
    orderBy: { shift: { date: 'asc' } },
  });
}
type Mark = Awaited<ReturnType<typeof marksInPeriod>>[number];

const ATTENDED: AttendanceStatus[] = ['PRESENT', 'LATE', 'LEFT_EARLY'];

/** Marked / present / … / rate for a group of marks. Replaced marks are left out. */
interface AttendanceCounts {
  marked: number;
  present: number;
  late: number;
  leftEarly: number;
  absentNotice: number;
  noShow: number;
  rate: number | null;
}
function attendanceCounts(marks: Mark[]): AttendanceCounts {
  const real = marks.filter((m) => m.status !== 'REPLACED');
  const n = (st: AttendanceStatus) => real.filter((m) => m.status === st).length;
  const attended = real.filter((m) => ATTENDED.includes(m.status)).length;
  return {
    marked: real.length,
    present: n('PRESENT'),
    late: n('LATE'),
    leftEarly: n('LEFT_EARLY'),
    absentNotice: n('ABSENT_NOTICE'),
    noShow: n('NO_SHOW'),
    rate: pct(attended, real.length),
  };
}
const ATTENDANCE_COLUMNS = [
  col('marked', 'Shifts marked', 'int'),
  col('present', 'Present', 'int'),
  col('late', 'Late', 'int'),
  col('leftEarly', 'Left early', 'int'),
  col('absentNotice', 'Absent with notice', 'int'),
  col('noShow', 'No-show', 'int'),
  col('rate', 'Attendance rate', 'percent'),
];
const ATTENDANCE_NOTE =
  'Attendance rate = present, late or left early ÷ shifts marked. Replaced shifts are not counted.';

function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const t of items) m.set(key(t), [...(m.get(key(t)) ?? []), t]);
  return m;
}

/** Pay and billing earned in the period by each assignment, from approved marks only. */
function earnings(marks: Mark[]) {
  return [...groupBy(marks, (m) => m.assignment.id).values()].map((ms) => {
    const a = (ms[0] as Mark).assignment;
    const worked: WorkedShift[] = ms.map((m) => ({
      status: m.status,
      hoursWorked: m.hoursWorked === null ? null : Number(m.hoursWorked),
      shiftHours: shiftHours(m.shift.start, m.shift.end),
      approved: m.approvedAt !== null,
    }));
    const scheduled = a.allDays ? a.job._count.shifts : a._count.days;
    const clientRate = a.job.clientRate === null ? null : Number(a.job.clientRate);
    return {
      a,
      waiting: ms.filter((m) => m.approvedAt === null && m.status !== 'REPLACED').length,
      pay: computeEarnings(a.job.payBasis, Number(a.rate), worked, scheduled),
      bill:
        clientRate === null ? null : computeEarnings(a.job.payBasis, clientRate, worked, scheduled),
    };
  });
}

/** Assignments counted as placements, dated by when the person said yes (or were offered). */
function placementsInPeriod(db: Db, s: Scope) {
  return db.assignment.findMany({
    where: {
      status: { in: ['CONFIRMED', 'COMPLETED'] },
      job: jobScope(s),
      OR: [{ respondedAt: inPeriod(s) }, { respondedAt: null, offeredAt: inPeriod(s) }],
    },
    select: {
      respondedAt: true,
      offeredAt: true,
      candidateId: true,
      jobId: true,
      candidate: { select: { source: true } },
    },
  });
}

function months(from: string, to: string): string[] {
  const out: string[] = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const end = to.slice(0, 7);
  for (;;) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    if (key > end) return out;
    out.push(key);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
}

type Build = Omit<Report, 'kind' | 'title' | 'from' | 'to'>;
const BUILDERS: Record<ReportKind, (db: Db, s: Scope) => Promise<Build>> = {
  async placements(db, s) {
    const [apps, placed] = await Promise.all([
      db.application.findMany({
        where: { createdAt: inPeriod(s), job: jobScope(s) },
        select: { createdAt: true },
      }),
      placementsInPeriod(db, s),
    ]);
    const month = (d: Date) => colomboToday(d).slice(0, 7);
    const columns = [
      col('month', 'Month'),
      col('applications', 'Applications', 'int'),
      col('placements', 'Placements', 'int'),
    ];
    const rows = months(s.from, s.to).map((m) => ({
      month: m,
      applications: apps.filter((a) => month(a.createdAt) === m).length,
      placements: placed.filter((p) => month(p.respondedAt ?? p.offeredAt) === m).length,
    }));
    return {
      columns,
      rows,
      totals: totalsRow(columns, rows),
      note: 'A placement is a confirmed or completed assignment, counted in the month the person said yes.',
    };
  },

  async 'attendance-jobs'(db, s) {
    const marks = await marksInPeriod(db, s);
    const columns = [col('job', 'Job'), col('client', 'Client'), ...ATTENDANCE_COLUMNS];
    const rows = [...groupBy(marks, (m) => m.assignment.job.id).values()]
      .map((ms) => {
        const job = (ms[0] as Mark).assignment.job;
        return { job: job.title, client: job.company?.name ?? null, ...attendanceCounts(ms) };
      })
      .sort((a, b) => String(a.job).localeCompare(String(b.job)));
    const totals = totalsRow(columns, rows);
    if (totals) totals.rate = attendanceCounts(marks).rate;
    return { columns, rows, totals, note: ATTENDANCE_NOTE };
  },

  async 'attendance-workers'(db, s) {
    const marks = await marksInPeriod(db, s);
    const columns = [
      col('name', 'Name'),
      col('phone', 'Phone'),
      col('district', 'District'),
      ...ATTENDANCE_COLUMNS,
    ];
    const rows = [...groupBy(marks, (m) => m.assignment.candidate.id).values()]
      .map((ms) => {
        const c = (ms[0] as Mark).assignment.candidate;
        return { name: c.name, phone: c.phone, district: c.district, ...attendanceCounts(ms) };
      })
      .sort(
        (a, b) => (a.rate ?? 101) - (b.rate ?? 101) || String(a.name).localeCompare(String(b.name)),
      );
    const totals = totalsRow(columns, rows);
    if (totals) totals.rate = attendanceCounts(marks).rate;
    return { columns, rows, totals, note: `${ATTENDANCE_NOTE} Lowest rate first.` };
  },

  async 'no-shows'(db, s) {
    const marks = (await marksInPeriod(db, s)).filter((m) => m.status === 'NO_SHOW');
    const columns = [
      col('date', 'Date', 'date'),
      col('name', 'Name'),
      col('phone', 'Phone'),
      col('job', 'Job'),
      col('client', 'Client'),
      col('note', 'Note'),
    ];
    const rows = marks
      .map((m) => ({
        date: toDateKey(m.shift.date),
        name: m.assignment.candidate.name,
        phone: m.assignment.candidate.phone,
        job: m.assignment.job.title,
        client: m.assignment.job.company?.name ?? null,
        note: m.note,
      }))
      .reverse();
    return { columns, rows, totals: null, note: 'Newest first.' };
  },

  async pay(db, s) {
    const e = earnings(await marksInPeriod(db, s));
    const columns = [
      col('job', 'Job'),
      col('client', 'Client'),
      col('workers', 'Workers', 'int'),
      col('days', 'Days', 'num'),
      col('hours', 'Hours', 'num'),
      col('pay', 'Pay (LKR)', 'money'),
      col('waiting', 'Marks waiting', 'int'),
    ];
    const rows = [...groupBy(e, (x) => x.a.job.id).values()]
      .map((xs) => {
        const job = (xs[0] as (typeof e)[number]).a.job;
        return {
          job: job.title,
          client: job.company?.name ?? null,
          workers: xs.filter((x) => x.pay.daysWorked > 0 || x.pay.hoursWorked > 0).length,
          days: roundMoney(xs.reduce((n, x) => n + x.pay.daysWorked, 0)),
          hours: roundMoney(xs.reduce((n, x) => n + x.pay.hoursWorked, 0)),
          pay: roundMoney(xs.reduce((n, x) => n + x.pay.amount, 0)),
          waiting: xs.reduce((n, x) => n + x.waiting, 0),
        };
      })
      .sort((a, b) => b.pay - a.pay);
    return {
      columns,
      rows,
      totals: totalsRow(columns, rows),
      note: 'Pay earned on shifts in the period, from approved attendance only. Marks waiting are not counted until approved.',
    };
  },

  async billing(db, s) {
    const e = earnings(await marksInPeriod(db, s)).filter((x) => x.a.job.company);
    const unbilled = new Set(e.filter((x) => !x.bill).map((x) => x.a.job.id)).size;
    const columns = [
      col('client', 'Client'),
      col('jobs', 'Jobs', 'int'),
      col('days', 'Billable days', 'num'),
      col('hours', 'Billable hours', 'num'),
      col('billable', 'Billable (LKR)', 'money'),
      col('pay', 'Pay cost (LKR)', 'money'),
      col('margin', 'Margin (LKR)', 'money'),
    ];
    const rows = [
      ...groupBy(
        e.filter((x) => x.bill),
        (x) => x.a.job.company?.id ?? '',
      ).values(),
    ]
      .map((xs) => {
        const billable = roundMoney(xs.reduce((n, x) => n + (x.bill?.amount ?? 0), 0));
        const pay = roundMoney(xs.reduce((n, x) => n + x.pay.amount, 0));
        return {
          client: (xs[0] as (typeof e)[number]).a.job.company?.name ?? '',
          jobs: new Set(xs.map((x) => x.a.job.id)).size,
          days: roundMoney(xs.reduce((n, x) => n + (x.bill?.daysWorked ?? 0), 0)),
          hours: roundMoney(xs.reduce((n, x) => n + (x.bill?.hoursWorked ?? 0), 0)),
          billable,
          pay,
          margin: roundMoney(billable - pay),
        };
      })
      .sort((a, b) => b.billable - a.billable);
    return {
      columns,
      rows,
      totals: totalsRow(columns, rows),
      note:
        'Approved attendance × the job’s client rate. No-shows and absences are not billable; a replaced shift is billed once, for the replacement.' +
        (unbilled
          ? ` ${unbilled} job${unbilled === 1 ? ' has' : 's have'} no client rate and ${unbilled === 1 ? 'is' : 'are'} left out.`
          : ''),
    };
  },

  async jobs(db, s) {
    const [jobs, placed] = await Promise.all([
      db.job.findMany({
        where: {
          ...jobScope(s),
          status: { not: 'DRAFT' },
          OR: [
            { createdAt: inPeriod(s) },
            { shifts: { some: { date: { gte: fromDateKey(s.from), lte: fromDateKey(s.to) } } } },
          ],
        },
        select: {
          id: true,
          type: true,
          district: true,
          _count: {
            select: {
              shifts: { where: { date: { gte: fromDateKey(s.from), lte: fromDateKey(s.to) } } },
            },
          },
        },
      }),
      placementsInPeriod(db, s),
    ]);
    const columns = [
      col('type', 'Type'),
      col('district', 'District'),
      col('jobs', 'Jobs', 'int'),
      col('shifts', 'Shifts in period', 'int'),
      col('placed', 'People placed', 'int'),
    ];
    const rows = [...groupBy(jobs, (j) => `${j.type}|${j.district}`).values()]
      .map((js) => {
        const ids = new Set(js.map((j) => j.id));
        const first = js[0] as (typeof jobs)[number];
        return {
          type: JOB_TYPES[first.type],
          district: first.district,
          jobs: js.length,
          shifts: js.reduce((n, j) => n + j._count.shifts, 0),
          placed: placed.filter((p) => ids.has(p.jobId)).length,
        };
      })
      .sort((a, b) => b.jobs - a.jobs || a.type.localeCompare(b.type));
    return {
      columns,
      rows,
      totals: totalsRow(columns, rows),
      note: 'Published jobs created in the period or with shifts in it. Placements as in “Placements by month”.',
    };
  },

  async sources(db, s) {
    const [cands, apps, placed] = await Promise.all([
      db.candidate.groupBy({
        by: ['source'],
        where: { createdAt: inPeriod(s), deletedAt: null, mergedIntoId: null },
        _count: true,
      }),
      db.application.groupBy({
        by: ['source'],
        where: { createdAt: inPeriod(s), job: jobScope(s) },
        _count: true,
      }),
      placementsInPeriod(db, s),
    ]);
    const columns = [
      col('source', 'Source'),
      col('candidates', 'New people', 'int'),
      col('applications', 'Applications', 'int'),
      col('placements', 'Placements', 'int'),
      col('share', 'Share of placements', 'percent'),
    ];
    const rows = (Object.keys(SOURCES) as (keyof typeof SOURCES)[]).map((src) => {
      const p = placed.filter((x) => x.candidate.source === src).length;
      return {
        source: SOURCES[src],
        candidates: cands.find((c) => c.source === src)?._count ?? 0,
        applications: apps.find((a) => a.source === src)?._count ?? 0,
        placements: p,
        share: pct(p, placed.length),
      };
    });
    const totals = totalsRow(columns, rows);
    if (totals) totals.share = placed.length ? 100 : null;
    return {
      columns,
      rows,
      totals,
      note: 'New people by how they first reached us; placements by the placed person’s source.',
    };
  },
};

export async function buildReport(db: Db, kind: ReportKind, scope: Scope): Promise<Report> {
  const built = await BUILDERS[kind](db, scope);
  return { kind, title: REPORTS[kind], from: scope.from, to: scope.to, ...built };
}

/** A report's cells as CSV rows (numbers stay numbers; the totals row comes last). */
export function reportCsv(r: Report): { header: string[]; rows: Value[][] } {
  const line = (row: Row) => r.columns.map((c) => row[c.key] ?? null);
  return {
    header: r.columns.map((c) => (c.kind === 'percent' ? `${c.label} (%)` : c.label)),
    rows: [...r.rows.map(line), ...(r.totals ? [line(r.totals)] : [])],
  };
}
