import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endSession, getToken, saveSession } from '../lib/session';
import { ROLE_PERMISSIONS, type Role } from '../shared/permissions';
import { json, mockApi } from '../test/api';
import { renderWithProviders } from '../test/render';
import { AccountPage } from './account/AccountPage';
import { ActivityPage } from './activity/ActivityPage';
import { changes, describe as describeAction } from './activity/changes';
import { AdminLayout } from './AdminLayout';
import { AdminRoot } from './AdminRoot';
import { defaultRates } from './jobs/payDefaults';
import { PayTab } from './pay/PayTab';
import type { JobPay } from './pay/types';
import { ReportsPage } from './reports/ReportsPage';
import { SettingsPage } from './settings/SettingsPage';
import { StaffPage } from './staff/StaffPage';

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
        <Route path="login" element={<p>Sign-in page</p>} />
        <Route element={<AdminLayout />}>
          <Route path="pay" element={<PayTab jobId="j1" />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="staff" element={<StaffPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="account" element={<AccountPage />} />
        </Route>
      </Route>
    </Routes>,
    { route },
  );

const sentBody = (fetch: ReturnType<typeof mockApi>, method: string, path: string): unknown => {
  const call = fetch.mock.calls.find(
    ([u, i]) => String(u).split('?')[0]?.endsWith(`/api${path}`) && i?.method === method,
  );
  return call ? JSON.parse(String(call[1]?.body ?? 'null')) : undefined;
};

beforeEach(() => saveSession('t-1', '2099-01-01T00:00:00Z', false));
afterEach(() => {
  endSession();
  vi.unstubAllGlobals();
});

describe('navigation', () => {
  it('shows money and admin screens only to roles that may use them', async () => {
    mockApi({
      '/auth/me': me('COORDINATOR'),
      '/admin/reports/placements': {
        kind: 'placements',
        title: 'Placements by month',
        from: '2026-07-01',
        to: '2026-12-06',
        columns: [],
        rows: [],
        totals: null,
        note: '',
        ownJobsOnly: true,
      },
    });
    app('/admin/reports');
    const [side] = await screen.findAllByRole('navigation', { name: 'Dashboard' });
    const links = within(side as HTMLElement)
      .getAllByRole('link')
      .map((a) => a.textContent);
    expect(links).toContain('Reports');
    expect(links).not.toContain('Staff');
    expect(links).not.toContain('Settings');
    expect(links).not.toContain('Activity');
  });
});

const pay: JobPay = {
  job: {
    id: 'j1',
    title: 'Weekend Promoter',
    payBasis: 'PER_DAY',
    payRate: 3000,
    clientRate: 4500,
    client: 'Sample Foods (Pvt) Ltd',
  },
  rows: [
    {
      assignmentId: 'a1',
      candidate: { id: 'c1', name: 'Nimali Perera', phone: '+94775550101' },
      assignmentStatus: 'CONFIRMED',
      rate: 3000,
      waiting: 0,
      days: 2,
      hours: 16,
      amount: 6000,
      billing: { daysWorked: 2, hoursWorked: 16, amount: 9000 },
      line: {
        id: 'p1',
        status: 'APPROVED',
        approvedBy: 'Manager',
        approvedAt: '2026-12-05T10:00:00Z',
        paidAt: null,
        reference: null,
      },
    },
    {
      assignmentId: 'a2',
      candidate: { id: 'c2', name: 'Kasun Silva', phone: '+94775550102' },
      assignmentStatus: 'CONFIRMED',
      rate: 3000,
      waiting: 1,
      days: 1,
      hours: 8,
      amount: 3000,
      billing: { daysWorked: 1, hoursWorked: 8, amount: 4500 },
      line: {
        id: 'p2',
        status: 'PENDING',
        approvedBy: null,
        approvedAt: null,
        paidAt: null,
        reference: null,
      },
    },
  ],
  totals: {
    pay: 9000,
    pending: 3000,
    approved: 6000,
    paid: 0,
    billable: 13500,
    billableDays: 3,
    billableHours: 24,
    waiting: 1,
  },
};

describe('pay & billing', () => {
  it('shows totals, holds back pay with marks waiting, and records a payment', async () => {
    const fetch = mockApi({
      '/auth/me': me('MANAGER'),
      '/admin/jobs/j1/pay': pay,
      'POST /admin/pay-lines/p1/paid': { id: 'p1', status: 'PAID' },
    });
    app('/admin/pay');
    expect(await screen.findByText('LKR 13,500')).toBeInTheDocument();
    expect(screen.getByText(/1 attendance mark still need approving/)).toBeInTheDocument();
    const kasun = screen.getByRole('link', { name: 'Kasun Silva' }).closest('tr') as HTMLElement;
    expect(within(kasun).getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Approve ready pay (0)' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Mark paid' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark paid' }));
    expect(await within(dialog).findByText('Enter the bank or cash reference')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Payment reference/), 'BOC-4471');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark paid' }));
    await waitFor(() =>
      expect(sentBody(fetch, 'POST', '/admin/pay-lines/p1/paid')).toEqual({
        reference: 'BOC-4471',
      }),
    );
  });
});

describe('reports', () => {
  const report = {
    kind: 'pay',
    title: 'Pay by job',
    from: '2026-11-01',
    to: '2026-12-06',
    columns: [
      { key: 'job', label: 'Job', kind: 'text' },
      { key: 'pay', label: 'Pay (LKR)', kind: 'money' },
    ],
    rows: [{ job: 'Weekend Promoter', pay: 9000 }],
    totals: { job: 'Total', pay: 9000 },
    note: 'Approved attendance only.',
    ownJobsOnly: false,
  };

  it('shows the chosen report with totals and downloads it as CSV', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const fetch = mockApi({
      '/auth/me': me('OWNER'),
      '/admin/reports/pay': report,
      '/admin/reports/pay.csv': () =>
        new Response('Job,Pay\r\n', { headers: { 'content-type': 'text/csv' } }),
    });
    app('/admin/reports?kind=pay&from=2026-11-01');
    expect(await screen.findByRole('heading', { name: 'Pay by job' })).toBeInTheDocument();
    expect(screen.getAllByText('LKR 9,000')).toHaveLength(2);
    expect(
      fetch.mock.calls.some(([u]) => String(u).includes('/admin/reports/pay?from=2026-11-01')),
    ).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: /Download CSV/ }));
    await waitFor(() => expect(createObjectURL).toHaveBeenCalled());
    const csvCall = fetch.mock.calls.find(([u]) => String(u).includes('/admin/reports/pay.csv'));
    expect(new Headers(csvCall?.[1]?.headers).get('Authorization')).toBe('Bearer t-1');
  });
});

describe('staff', () => {
  it('adds a staff member and shows the one-time password once', async () => {
    const fetch = mockApi({
      '/auth/me': me('OWNER'),
      '/admin/staff': [
        {
          id: 'u1',
          name: 'Test Staff',
          email: 'x@demo.pluggus.lk',
          role: 'OWNER',
          phone: null,
          active: true,
          lastLoginAt: null,
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
      'POST /admin/staff': () => json({ user: { id: 'u2' }, password: 'k7Qm-x3Rt-9wPa-Hn4e' }, 201),
    });
    app('/admin/staff');
    await userEvent.click(await screen.findByRole('button', { name: 'Add staff member' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Nadee Perera');
    await userEvent.type(within(dialog).getByLabelText(/Email/), 'nadee@demo.pluggus.lk');
    await userEvent.selectOptions(within(dialog).getByLabelText(/Role/), 'COORDINATOR');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add and make password' }));
    expect(await screen.findByDisplayValue('k7Qm-x3Rt-9wPa-Hn4e')).toBeInTheDocument();
    expect(sentBody(fetch, 'POST', '/admin/staff')).toEqual({
      name: 'Nadee Perera',
      email: 'nadee@demo.pluggus.lk',
      role: 'COORDINATOR',
      phone: null,
    });
  });
});

describe('activity', () => {
  it('lists changes with what changed', async () => {
    mockApi({
      '/auth/me': me('MANAGER'),
      '/admin/staff/options': [],
      '/admin/activity/entities': ['Job'],
      '/admin/activity': {
        data: [
          {
            id: 'l1',
            at: '2026-12-06T04:30:00Z',
            staff: 'Dilini Owner',
            entity: 'Job',
            entityId: 'j1',
            action: 'UPDATE',
            before: { payRate: 3000, updatedAt: 'a' },
            after: { payRate: 3500, updatedAt: 'b' },
            ip: null,
          },
        ],
        page: 1,
        pageSize: 25,
        total: 1,
      },
    });
    app('/admin/activity');
    expect(await screen.findByText(/Updated job/)).toBeInTheDocument();
    expect(screen.getByText('1 change')).toBeInTheDocument();
    expect(screen.getByText('3500')).toBeInTheDocument();
  });

  it('reads as a sentence', () => {
    expect(describeAction('LOGIN', 'StaffUser')).toBe('Signed in');
    expect(describeAction('PAID', 'PayLine')).toBe('Marked as paid: pay');
    expect(describeAction('UPDATE', 'ServiceRequest')).toBe('Updated company request');
    expect(describeAction('STATUS_CHANGE', 'Job')).toBe('Status change job');
  });

  it('finds only real changes', () => {
    expect(changes({ a: 1, b: 'x', updatedAt: 1 }, { a: 2, b: 'x', updatedAt: 2 })).toEqual([
      { field: 'a', before: '1', after: '2' },
    ]);
    expect(changes(undefined, { name: 'New' })).toEqual([
      { field: 'name', before: '—', after: 'New' },
    ]);
  });
});

const settings = {
  contact: {
    phone: '+94115550100',
    jobsPhone: '+94783379901',
    whatsapp: '+94783379901',
    email: 'hello@example.com',
    officeHours: 'Mon – Sat',
    address: 'Colombo',
  },
  social: { facebook: '', instagram: '', tiktok: '', linkedin: '' },
  privacyNotice: {
    updated: 'December 2026',
    text: '## Who we are\n\nA sample notice for the demo.',
  },
  facebookPage: { pageId: '', pageName: 'Pluggus Media (sample)' },
  payDefaults: { PER_DAY: 3500, PER_HOUR: 450, PER_MONTH: 60000, clientMarkupPercent: 55 },
};

describe('settings', () => {
  it('is read-only for managers', async () => {
    mockApi({ '/auth/me': me('MANAGER'), '/admin/settings': settings });
    app('/admin/settings');
    expect(await screen.findByLabelText('Office hours')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('saves one section for the owner', async () => {
    const fetch = mockApi({
      '/auth/me': me('OWNER'),
      '/admin/settings': settings,
      'PUT /admin/settings/contact': {},
    });
    app('/admin/settings');
    const hours = await screen.findByLabelText('Office hours');
    await userEvent.clear(hours);
    await userEvent.type(hours, 'Mon – Fri, 9 am – 5 pm');
    const section = screen.getByRole('region', { name: 'Contact details' });
    await userEvent.click(within(section).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(sentBody(fetch, 'PUT', '/admin/settings/contact')).toMatchObject({
        officeHours: 'Mon – Fri, 9 am – 5 pm',
        phone: '+94115550100',
      }),
    );
  });
});

describe('account', () => {
  it('changes the password and signs out', async () => {
    const fetch = mockApi({
      '/auth/me': me('RECRUITER'),
      'POST /auth/password': () => new Response(null, { status: 204 }),
    });
    app('/admin/account');
    await userEvent.type(await screen.findByLabelText('Current password'), 'old-password-1');
    await userEvent.type(screen.getByLabelText('New password'), 'a brand new password');
    await userEvent.type(screen.getByLabelText('New password again'), 'a brand new password');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Sign-in page')).toBeInTheDocument();
    expect(sentBody(fetch, 'POST', '/auth/password')).toMatchObject({
      next: 'a brand new password',
    });
    expect(getToken()).toBeNull();
  });
});

describe('default rates', () => {
  it('adds the markup and rounds to LKR 50', () => {
    const d = { PER_DAY: 3500, PER_HOUR: 450, PER_MONTH: 60000, clientMarkupPercent: 55 };
    expect(defaultRates(d, 'PER_DAY')).toEqual({ pay: 3500, client: 5450 });
    expect(defaultRates(d, 'PER_HOUR')).toEqual({ pay: 450, client: 700 });
    expect(defaultRates(d, 'FIXED')).toBeNull();
  });
});
