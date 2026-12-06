import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { endSession, saveSession } from '../lib/session';
import { ROLE_PERMISSIONS, type Role } from '../shared/permissions';
import { json, mockApi } from '../test/api';
import { renderWithProviders } from '../test/render';
import { AdminLayout } from './AdminLayout';
import { AdminRoot } from './AdminRoot';
import { ApplicationsPage } from './applications/ApplicationsPage';
import type { ApplicationRow } from './applications/types';
import { CandidateFormPage } from './candidates/CandidateFormPage';
import { CandidatePage } from './candidates/CandidatePage';
import type { CandidateDetail } from './candidates/types';
import { RequestsPage } from './inbox/RequestsPage';
import type { ServiceRequest } from './inbox/types';
import { JobDetailPage } from './jobs/JobDetailPage';
import { JobFormPage } from './jobs/JobFormPage';
import { JobsPage } from './jobs/JobsPage';
import type { AdminJob, JobDetail } from './jobs/types';

const me = (role: Role) => ({
  user: {
    id: 'u1',
    name: 'Test Staff',
    email: 'x@demo.pluggus.lk',
    role,
    permissions: ROLE_PERMISSIONS[role],
  },
});
const page = <T,>(data: T[]) => ({ data, page: 1, pageSize: 25, total: data.length });
const staffOptions = [{ id: 'u1', name: 'Test Staff', role: 'OWNER' }];

const app = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/admin" element={<AdminRoot />}>
        <Route element={<AdminLayout />}>
          <Route path="jobs" element={<JobsPage />} />
          <Route path="jobs/new" element={<JobFormPage />} />
          <Route path="jobs/:id" element={<JobDetailPage />} />
          <Route path="jobs/:id/edit" element={<JobFormPage />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="candidates/new" element={<CandidateFormPage />} />
          <Route path="candidates/:id" element={<CandidatePage />} />
          <Route path="requests" element={<RequestsPage />} />
        </Route>
      </Route>
    </Routes>,
    { route },
  );

const job: AdminJob = {
  id: 'j1',
  slug: 'weekend-promoter-s01',
  title: 'Weekend Promoter',
  type: 'PROMOTION',
  status: 'DRAFT',
  description: 'Hand out samples.',
  requirements: null,
  district: 'Colombo',
  siteAddress: null,
  startDate: '2026-12-12',
  endDate: '2026-12-13',
  workingDays: 'EVERY_DAY',
  duration: 'FEW_DAYS',
  customDates: [],
  shiftStart: '09:00',
  shiftEnd: '17:00',
  peoplePerDay: 4,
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
  counts: { applications: 2, shifts: 2, assignments: 0 },
};

const sentBody = (fetch: ReturnType<typeof mockApi>, method: string, path: string): unknown => {
  const call = fetch.mock.calls.find(
    ([u, i]) => String(u).endsWith(`/api${path}`) && i?.method === method,
  );
  return call ? JSON.parse(String(call[1]?.body ?? 'null')) : undefined;
};

beforeEach(() => saveSession('t-1', '2099-01-01T00:00:00Z', false));
afterEach(() => {
  endSession();
  vi.unstubAllGlobals();
});

describe('navigation', () => {
  it('shows only the screens the role may use', async () => {
    mockApi({ '/auth/me': me('COORDINATOR'), '/admin/jobs': page([]) });
    app('/admin/jobs');
    const [side] = await screen.findAllByRole('navigation', { name: 'Dashboard' });
    const links = within(side as HTMLElement)
      .getAllByRole('link')
      .map((a) => a.textContent);
    expect(links).toEqual(
      expect.arrayContaining(['Overview', 'Jobs', 'Candidates', 'Companies', 'Requests']),
    );
    expect(links).not.toContain('Applications');
  });

  it('puts the extra screens under More on phones', async () => {
    mockApi({ '/auth/me': me('OWNER'), '/admin/jobs': page([]) });
    app('/admin/jobs');
    const [, tabs] = await screen.findAllByRole('navigation', { name: 'Dashboard' });
    await userEvent.click(within(tabs as HTMLElement).getByRole('button', { name: 'More' }));
    expect(within(tabs as HTMLElement).getByRole('link', { name: 'Messages' })).toBeInTheDocument();
  });
});

describe('jobs', () => {
  it('lists jobs and keeps filters in the address', async () => {
    const fetch = mockApi({
      '/auth/me': me('RECRUITER'),
      '/admin/jobs': page([{ ...job, newApplications: 1 }]),
    });
    app('/admin/jobs');
    expect(await screen.findByRole('link', { name: 'Weekend Promoter' })).toBeInTheDocument();
    expect(screen.getByText('(1 new)')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'OPEN');
    await waitFor(() =>
      expect(fetch.mock.calls.some(([u]) => String(u).includes('/admin/jobs?status=OPEN'))).toBe(
        true,
      ),
    );
  });

  it('checks the form and saves a draft', async () => {
    const fetch = mockApi({
      '/auth/me': me('OWNER'),
      '/admin/staff/options': staffOptions,
      '/admin/companies/options': [],
      'POST /admin/jobs': { id: 'j9' },
      '/admin/jobs/j9': { ...detail(), job: { ...job, id: 'j9' } },
    });
    app('/admin/jobs/new');
    await userEvent.click(await screen.findByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText('Enter a job title')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Job title/), 'Weekend Promoter');
    await userEvent.type(screen.getByLabelText(/Description/), 'Hand out samples at the mall.');
    await userEvent.selectOptions(screen.getByLabelText(/District/), 'Kandy');
    await userEvent.type(screen.getByLabelText(/Pay rate/), '3500');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Weekend Promoter' }),
    ).toBeInTheDocument();
    expect(sentBody(fetch, 'POST', '/admin/jobs')).toMatchObject({
      title: 'Weekend Promoter',
      district: 'Kandy',
      payRate: 3500,
      companyId: null,
    });
  });

  it('publishes a draft after asking', async () => {
    const fetch = mockApi({
      '/auth/me': me('OWNER'),
      '/admin/jobs/j1': detail(),
      'POST /admin/jobs/j1/status': { id: 'j1', status: 'OPEN' },
    });
    app('/admin/jobs/j1');
    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));
    await waitFor(() =>
      expect(sentBody(fetch, 'POST', '/admin/jobs/j1/status')).toEqual({ status: 'OPEN' }),
    );
    expect(await screen.findByText('Job updated')).toBeInTheDocument();
  });
});

const detail = (): JobDetail => ({
  job,
  facebookPosts: [],
  fromRequests: [],
  coverage: [],
  placed: 0,
  applications: { NEW: 2 },
});

describe('applications', () => {
  const row = (id: string, name: string): ApplicationRow => ({
    id,
    status: 'NEW',
    message: null,
    source: 'WEBSITE',
    createdAt: '2026-12-05T10:00:00Z',
    candidate: {
      id: `c-${id}`,
      name,
      phone: '+94775551001',
      district: 'Colombo',
      isPromoter: true,
      status: 'ACTIVE',
      hasCv: false,
    },
    job: { id: 'j1', title: 'Weekend Promoter', slug: 's', status: 'OPEN' },
    assignedTo: null,
  });

  it('changes the status of the selected applications together', async () => {
    const fetch = mockApi({
      '/auth/me': me('RECRUITER'),
      '/admin/staff/options': staffOptions,
      '/admin/applications': {
        ...page([row('a1', 'Nimali Perera'), row('a2', 'Kasun Silva')]),
        counts: { NEW: 2 },
      },
      'POST /admin/applications/bulk': { updated: 2 },
    });
    app('/admin/applications');
    await userEvent.click(await screen.findByLabelText('Select all on this page'));
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    await userEvent.selectOptions(
      screen.getByLabelText('New status for the selected applications'),
      'SHORTLISTED',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(await screen.findByText('2 applications updated')).toBeInTheDocument();
    expect(sentBody(fetch, 'POST', '/admin/applications/bulk')).toEqual({
      ids: ['a1', 'a2'],
      status: 'SHORTLISTED',
    });
  });
});

describe('candidates', () => {
  it('points to the existing profile when the phone is taken', async () => {
    mockApi({
      '/auth/me': me('RECRUITER'),
      'POST /admin/candidates': () =>
        json(
          {
            error: {
              code: 'PHONE_TAKEN',
              message: 'Someone with this number is already saved.',
              details: { candidateId: 'c7' },
            },
          },
          409,
        ),
    });
    app('/admin/candidates/new');
    await userEvent.type(await screen.findByLabelText(/Full name/), 'Nimali Perera');
    await userEvent.type(screen.getByLabelText(/^Phone/), '077 555 1001');
    await userEvent.selectOptions(screen.getByLabelText(/District/), 'Colombo');
    await userEvent.click(screen.getByLabelText(/privacy notice/));
    await userEvent.click(screen.getByRole('button', { name: 'Add candidate' }));
    expect(await screen.findByRole('link', { name: 'Open the existing profile' })).toHaveAttribute(
      'href',
      '/admin/candidates/c7',
    );
  });

  it('deletes personal data only after confirming', async () => {
    const profile: CandidateDetail = {
      candidate: {
        id: 'c1',
        name: 'Nimali Perera',
        phone: '+94775551001',
        email: null,
        dateOfBirth: '2000-01-01',
        age: 26,
        gender: null,
        district: 'Colombo',
        address: null,
        nicLast4: null,
        languages: ['SINHALA'],
        availability: [],
        interests: [],
        experience: null,
        heightCm: null,
        hasPhoto: false,
        hasCv: false,
        isJobSeeker: false,
        isPromoter: true,
        whatsappOptIn: false,
        consentAt: '2026-12-01T00:00:00Z',
        source: 'WEBSITE',
        status: 'ACTIVE',
        statusReason: null,
        rating: 4,
        anonymisedAt: null,
        createdAt: '2026-12-01T00:00:00Z',
        deletedAt: null,
      },
      mergedInto: null,
      mergedFrom: [],
      reliability: { percent: 90, marked: 10 },
      earnings: { total: 35000, paid: 30000, approved: 5000, pending: 0 },
      notes: [],
      applications: [],
      assignments: [],
      attendance: [],
    };
    const fetch = mockApi({
      '/auth/me': me('MANAGER'),
      '/admin/candidates/c1': profile,
      'POST /admin/candidates/c1/anonymise': { id: 'c1' },
      '/admin/candidates': page([]),
    });
    app('/admin/candidates/c1');
    expect(await screen.findByText('90%')).toBeInTheDocument();
    expect(screen.getByText('LKR 35,000')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete their data' }));
    expect(sentBody(fetch, 'POST', '/admin/candidates/c1/anonymise')).toBeUndefined();
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete for good' }),
    );
    await waitFor(() =>
      expect(sentBody(fetch, 'POST', '/admin/candidates/c1/anonymise')).toEqual({ confirm: true }),
    );
  });
});

describe('company requests', () => {
  const request: ServiceRequest = {
    id: 'r1',
    companyId: null,
    companyName: 'Sample Hardware (Pvt) Ltd',
    contactName: 'Mahesh',
    phone: '+94375550111',
    email: 'owner@hardware.example.com',
    need: 'PART_TIME_STAFF',
    roleTitle: 'Store helpers',
    positions: 3,
    startDate: null,
    endDate: null,
    budgetRange: null,
    district: 'Kurunegala',
    detail: 'Weekend help in the store.',
    status: 'NEW',
    staffNotes: null,
    createdAt: '2026-12-04T00:00:00Z',
    company: null,
    assignedTo: null,
    job: null,
  };

  it('turns a request into a draft job', async () => {
    const fetch = mockApi({
      '/auth/me': me('RECRUITER'),
      '/admin/staff/options': staffOptions,
      '/admin/companies/options': [],
      '/admin/requests': page([request]),
      '/admin/requests/r1': request,
      'POST /admin/requests/r1/convert': () => json({ jobId: 'j1' }, 201),
      '/admin/jobs/j1': detail(),
    });
    app('/admin/requests');
    await userEvent.click(await screen.findByRole('button', { name: 'Sample Hardware (Pvt) Ltd' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Create draft job' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit job' })).toBeInTheDocument();
    expect(
      fetch.mock.calls.some(
        ([u, i]) => String(u).endsWith('/requests/r1/convert') && i?.method === 'POST',
      ),
    ).toBe(true);
  });

  it('hides changes from staff who can only read requests', async () => {
    mockApi({
      '/auth/me': me('COORDINATOR'),
      '/admin/requests': page([request]),
      '/admin/requests/r1': request,
    });
    app('/admin/requests?open=r1');
    expect(await screen.findByText('Weekend help in the store.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create draft job' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Status')).toBeInTheDocument();
  });
});
