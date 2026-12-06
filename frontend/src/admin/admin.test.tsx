import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { endSession, getToken, saveSession } from '../lib/session';
import { mockApi } from '../test/api';
import { renderWithProviders } from '../test/render';
import { AdminLayout } from './AdminLayout';
import { AdminRoot } from './AdminRoot';
import { LoginPage } from './LoginPage';
import { OverviewPage } from './overview/OverviewPage';
import type { Overview } from './overview/types';

const user = {
  id: 'u1',
  name: 'Dilini Owner',
  email: 'owner@demo.pluggus.lk',
  role: 'OWNER',
  permissions: ['overview.view'],
};

const overview: Overview = {
  today: '2026-12-06',
  counts: {
    newApplications: 3,
    newRegistrations: 2,
    newRequests: 1,
    newMessages: 4,
    openJobs: 9,
    todayConfirmed: 7,
    todayNeeded: 9,
    shortShiftsNext7Days: 2,
    awaitingApproval: 0,
  },
  todayJobs: [
    {
      jobId: 'j1',
      title: 'Exhibition stall promoters',
      slug: 'x',
      client: 'Sample Electronics (Pvt) Ltd',
      district: 'Galle',
      site: null,
      start: '09:00',
      end: '18:00',
      confirmed: 2,
      needed: 5,
      shortBy: 3,
      level: 'red',
    },
    {
      jobId: 'j2',
      title: 'In-store tea sampling',
      slug: 'y',
      client: null,
      district: 'Kandy',
      site: null,
      start: '10:00',
      end: '18:00',
      confirmed: 3,
      needed: 3,
      shortBy: 0,
      level: 'green',
    },
  ],
  chart: Array.from({ length: 30 }, (_, i) => ({
    date: `2026-11-${String(7 + i).padStart(2, '0')}`.replace('2026-11-3', '2026-12-0'),
    applications: i % 3,
    placements: i % 2,
  })),
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const app = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/admin" element={<AdminRoot />}>
        <Route path="login" element={<LoginPage />} />
        <Route element={<AdminLayout />}>
          <Route index element={<OverviewPage />} />
        </Route>
      </Route>
    </Routes>,
    { route },
  );

afterEach(() => {
  endSession();
  vi.unstubAllGlobals();
});

describe('staff dashboard', () => {
  it('sends a signed-out visitor to the sign-in page', async () => {
    mockApi({});
    app('/admin');
    expect(await screen.findByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument();
  });

  it('shows the server message for a wrong password', async () => {
    mockApi({
      '/auth/login': () =>
        json(
          { error: { code: 'INVALID_LOGIN', message: 'That email and password don’t match.' } },
          401,
        ),
    });
    app('/admin/login');
    await userEvent.type(screen.getByLabelText('Email'), 'owner@demo.pluggus.lk');
    await userEvent.type(screen.getByLabelText('Password'), 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('don’t match');
    expect(getToken()).toBeNull();
  });

  it('signs in and shows the overview, shortest-staffed job first', async () => {
    const fetch = mockApi({
      '/auth/login': { token: 't-123', expiresAt: '2099-01-01T00:00:00Z', user },
      '/admin/overview': overview,
    });
    app('/admin/login?next=%2Fadmin');
    await userEvent.type(screen.getByLabelText('Email'), 'owner@demo.pluggus.lk');
    await userEvent.type(screen.getByLabelText('Password'), 'right-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { level: 1, name: /Dilini$/ })).toBeInTheDocument();
    expect(await screen.findByText('7 / 9')).toBeInTheDocument();
    expect(screen.getByText('Short by 3')).toBeInTheDocument();
    expect(screen.getByText('Full')).toBeInTheDocument();
    expect(getToken()).toBe('t-123');
    const overviewCall = fetch.mock.calls.find(([u]) => String(u).endsWith('/api/admin/overview'));
    expect(new Headers(overviewCall?.[1]?.headers).get('Authorization')).toBe('Bearer t-123');
  });

  it('offers the chart data as a table', async () => {
    saveSession('t-1', '2099-01-01T00:00:00Z', false);
    mockApi({ '/auth/me': { user }, '/admin/overview': overview });
    app('/admin');
    await userEvent.click(await screen.findByRole('button', { name: 'Show as table' }));
    expect(screen.getAllByRole('row')).toHaveLength(31);
  });

  it('returns to sign-in when the server ends the session', async () => {
    saveSession('t-old', '2099-01-01T00:00:00Z', false);
    mockApi({
      '/auth/me': () =>
        json({ error: { code: 'UNAUTHENTICATED', message: 'Your session has ended.' } }, 401),
    });
    app('/admin');
    expect(await screen.findByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument();
    expect(getToken()).toBeNull();
  });
});
