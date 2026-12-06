import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endSession, saveSession } from '../lib/session';
import { SupervisorPage } from '../pages/SupervisorPage';
import { ROLE_PERMISSIONS, type Role } from '../shared/permissions';
import { json, mockApi } from '../test/api';
import { renderWithProviders } from '../test/render';
import { AdminLayout } from './AdminLayout';
import { AdminRoot } from './AdminRoot';
import { JobDetailPage } from './jobs/JobDetailPage';
import type { AdminJob, JobDetail } from './jobs/types';
import { offerMessage } from './schedule/offer';
import { RosterPage } from './schedule/RosterPage';
import type { AssignCandidate, DayShift, Roster, Schedule } from './schedule/types';

const me = (role: Role) => ({
  user: {
    id: 'u1',
    name: 'Test Staff',
    email: 'x@demo.pluggus.lk',
    role,
    permissions: ROLE_PERMISSIONS[role],
  },
});

const app = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/admin" element={<AdminRoot />}>
        <Route element={<AdminLayout />}>
          <Route path="roster" element={<RosterPage />} />
          <Route path="jobs/:id" element={<JobDetailPage />} />
        </Route>
      </Route>
      <Route path="/supervisor/:token" element={<SupervisorPage />} />
    </Routes>,
    { route },
  );

const sentBody = (fetch: ReturnType<typeof mockApi>, method: string, path: string): unknown => {
  const call = fetch.mock.calls.find(
    ([u, i]) => String(u).split('?')[0]?.endsWith(`/api${path}`) && i?.method === method,
  );
  return call ? JSON.parse(String(call[1]?.body ?? 'null')) : undefined;
};

const job: AdminJob = {
  id: 'j1',
  slug: 'weekend-promoter-s01',
  title: 'Weekend Promoter',
  type: 'PROMOTION',
  status: 'OPEN',
  description: 'Hand out samples.',
  requirements: null,
  district: 'Colombo',
  siteAddress: 'Sample Mall, Colombo 3',
  startDate: '2026-12-12',
  endDate: '2026-12-13',
  workingDays: 'EVERY_DAY',
  duration: 'FEW_DAYS',
  customDates: [],
  shiftStart: '09:00',
  shiftEnd: '17:00',
  peoplePerDay: 2,
  payBasis: 'PER_DAY',
  payRate: 3500,
  clientRate: 5000,
  closingDate: null,
  isFeatured: false,
  publishedAt: null,
  createdAt: '2026-12-01T00:00:00Z',
  company: { id: 'co1', name: 'Sample Foods (Pvt) Ltd', industry: 'Food' },
  owner: { id: 'u1', name: 'Test Staff' },
  createdBy: { id: 'u1', name: 'Test Staff' },
  counts: { applications: 0, shifts: 2, assignments: 1 },
};
const detail: JobDetail = {
  job,
  facebookPosts: [],
  fromRequests: [],
  coverage: [],
  placed: 1,
  applications: {},
};

const coverage = { confirmed: 1, needed: 2, shortBy: 1, level: 'amber' as const };
const schedule: Schedule = {
  today: '2026-12-12',
  shifts: [
    {
      id: 's1',
      date: '2026-12-12',
      start: '09:00',
      end: '17:00',
      peopleNeeded: 2,
      notes: null,
      coverage,
    },
    {
      id: 's2',
      date: '2026-12-13',
      start: '09:00',
      end: '17:00',
      peopleNeeded: 2,
      notes: null,
      coverage,
    },
  ],
  rows: [
    {
      assignmentId: 'a1',
      status: 'CONFIRMED',
      allDays: true,
      rate: 3500,
      role: null,
      candidate: { id: 'c1', name: 'Nimali Perera', phone: '+94775550101', district: 'Colombo' },
      shiftIds: ['s1', 's2'],
      attendance: {},
    },
    {
      assignmentId: 'a2',
      status: 'OFFERED',
      allDays: true,
      rate: 3500,
      role: null,
      candidate: { id: 'c2', name: 'Kasun Silva', phone: '+94775550102', district: 'Colombo' },
      shiftIds: ['s1', 's2'],
      attendance: {},
    },
  ],
};

const day: DayShift = {
  job: {
    id: 'j1',
    title: 'Weekend Promoter',
    client: 'Sample Foods (Pvt) Ltd',
    district: 'Colombo',
    siteAddress: 'Sample Mall',
    status: 'OPEN',
  },
  shift: {
    id: 's1',
    date: '2026-12-12',
    start: '09:00',
    end: '17:00',
    peopleNeeded: 2,
    notes: null,
  },
  coverage,
  people: [
    {
      assignmentId: 'a1',
      status: 'CONFIRMED',
      role: null,
      candidate: { id: 'c1', name: 'Nimali Perera', phone: '+94775550101' },
      attendance: null,
    },
  ],
  standby: [],
};

beforeEach(() => saveSession('t-1', '2099-01-01T00:00:00Z', false));
afterEach(() => {
  endSession();
  vi.unstubAllGlobals();
});

describe('job tabs', () => {
  it('shows scheduling tabs only to roles that may use them', async () => {
    mockApi({ '/auth/me': me('RECRUITER'), '/admin/jobs/j1': detail });
    app('/admin/jobs/j1');
    const tabs = await screen.findByRole('group', { name: 'Sections' });
    const names = within(tabs)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(names).toEqual(['Overview', 'Applicants0', 'Schedule']);
  });

  it('draws the grid with coverage and statuses', async () => {
    mockApi({
      '/auth/me': me('COORDINATOR'),
      '/admin/jobs/j1': detail,
      '/admin/jobs/j1/schedule': schedule,
    });
    app('/admin/jobs/j1?tab=schedule');
    expect(await screen.findByRole('link', { name: 'Nimali Perera' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /1 of 2 confirmed/ })).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: 'Kasun Silva, Sat 12 Dec: Offered' }),
    ).toBeInTheDocument();
  });
});

describe('assign', () => {
  const found: AssignCandidate[] = [
    {
      id: 'c3',
      name: 'Dilini Fernando',
      phone: '+94775550103',
      district: 'Colombo',
      age: 22,
      rating: 4,
      reliability: 95,
      availability: ['WEEKENDS'],
      languages: ['SINHALA'],
      isPromoter: true,
      workedForClient: false,
      onJob: null,
      warnings: ['Booked on 12 Dec for Mall Launch'],
    },
  ];

  it('adds picked people and writes their WhatsApp offer', async () => {
    const fetch = mockApi({
      '/auth/me': me('COORDINATOR'),
      '/admin/jobs/j1': detail,
      '/admin/jobs/j1/schedule': schedule,
      '/admin/jobs/j1/assign/candidates': found,
      'POST /admin/jobs/j1/assignments': () =>
        json(
          {
            created: [{ assignmentId: 'a3', candidateId: 'c3', name: 'Dilini Fernando' }],
            skipped: [],
            warnings: {},
          },
          201,
        ),
    });
    app('/admin/jobs/j1?tab=assign');
    expect(await screen.findByText('Booked on 12 Dec for Mall Launch')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Pick Dilini Fernando' }));
    await userEvent.selectOptions(screen.getByLabelText('Add as'), 'STANDBY');
    await userEvent.click(screen.getByRole('button', { name: 'Add 1' }));
    await waitFor(() =>
      expect(sentBody(fetch, 'POST', '/admin/jobs/j1/assignments')).toEqual({
        candidateIds: ['c3'],
        allDays: true,
        shiftIds: [],
        status: 'STANDBY',
      }),
    );
    expect(await screen.findByText('1 added.')).toBeInTheDocument();

    const wa = screen.getByRole('link', { name: 'WhatsApp' });
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/94775550102\?text=Hi%20Kasun/);
  });

  it('asks for days before adding for some days only', async () => {
    mockApi({
      '/auth/me': me('COORDINATOR'),
      '/admin/jobs/j1': detail,
      '/admin/jobs/j1/schedule': schedule,
      '/admin/jobs/j1/assign/candidates': found,
    });
    app('/admin/jobs/j1?tab=assign');
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Pick Dilini Fernando' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Some days' }));
    expect(screen.getByRole('button', { name: 'Pick days first' })).toBeDisabled();
  });
});

describe('offer message', () => {
  it('says what, when, how much and where', () => {
    const text = offerMessage(
      {
        title: 'Weekend Promoter',
        district: 'Colombo',
        siteAddress: 'Sample Mall',
        payBasis: 'PER_DAY',
      },
      { name: 'Kasun Silva', rate: 3500, standby: false },
      schedule.shifts,
    );
    expect(text).toContain('Hi Kasun');
    expect(text).toContain('Dates: Sat 12 Dec and Sun 13 Dec');
    expect(text).toContain('LKR 3,500');
    expect(text).toContain('Place: Sample Mall');
    expect(text).toContain('reply YES');
  });
});

describe('roster', () => {
  it('marks attendance with one tap', async () => {
    const roster: Roster = { today: '2026-12-12', date: '2026-12-12', shifts: [day] };
    const fetch = mockApi({
      '/auth/me': me('COORDINATOR'),
      '/admin/roster': roster,
      'PUT /admin/attendance': { id: 'at1', status: 'PRESENT', hoursWorked: null },
    });
    app('/admin/roster');
    const group = await screen.findByRole('group', { name: 'Attendance for Nimali Perera' });
    await userEvent.click(within(group).getByRole('button', { name: 'Present' }));
    await waitFor(() =>
      expect(sentBody(fetch, 'PUT', '/admin/attendance')).toMatchObject({
        assignmentId: 'a1',
        shiftId: 's1',
        status: 'PRESENT',
      }),
    );
  });
});

describe('supervisor link', () => {
  const site = {
    date: '2026-12-12',
    expiresAt: '2026-12-13T06:30:00.000Z',
    confirmedAt: null,
    job: {
      title: 'Weekend Promoter',
      client: 'Sample Foods (Pvt) Ltd',
      district: 'Colombo',
      siteAddress: 'Sample Mall',
    },
    shift: { start: '09:00', end: '17:00', peopleNeeded: 2 },
    people: [
      {
        name: 'Nimali Perera',
        role: null,
        attendance: {
          status: 'PRESENT',
          checkIn: '09:05',
          checkOut: null,
          supervisorConfirmed: false,
        },
      },
    ],
  };

  it('shows names and confirms the list', async () => {
    const fetch = mockApi({
      '/supervisor/tok123': site,
      'POST /supervisor/tok123/confirm': { ok: true },
    });
    app('/supervisor/tok123');
    expect(await screen.findByRole('heading', { name: 'Weekend Promoter' })).toBeInTheDocument();
    expect(screen.getByText('Present')).toBeInTheDocument();
    expect(screen.queryByText(/555/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm this list is right' }));
    await waitFor(() =>
      expect(
        fetch.mock.calls.some(([u, i]) => String(u).endsWith('/confirm') && i?.method === 'POST'),
      ).toBe(true),
    );
  });

  it('explains an expired link', async () => {
    mockApi({});
    app('/supervisor/old');
    expect(
      await screen.findByRole('heading', { name: 'This link has expired' }),
    ).toBeInTheDocument();
  });
});
