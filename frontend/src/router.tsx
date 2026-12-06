import { createBrowserRouter } from 'react-router';
import { SiteLayout } from './layout/SiteLayout';
import { AboutPage } from './pages/AboutPage';
import { HomePage } from './pages/HomePage';
import { JobDetailPage } from './pages/JobDetailPage';
import { JobsPage } from './pages/JobsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { CompaniesPage, ContactPage, EventsPage, JoinPage } from './pages/SectionPages';
import { ServicesPage } from './pages/ServicesPage';
import { StatusPage } from './pages/StatusPage';

export const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/services', element: <ServicesPage /> },
      { path: '/jobs', element: <JobsPage /> },
      { path: '/jobs/:slug', element: <JobDetailPage /> },
      { path: '/join', element: <JoinPage /> },
      { path: '/companies', element: <CompaniesPage /> },
      { path: '/events', element: <EventsPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: '/status', element: <StatusPage /> },
  {
    path: '/supervisor/:token',
    lazy: () => import('./pages/SupervisorPage').then((m) => ({ Component: m.SupervisorPage })),
  },
  // Staff dashboard, loaded only when visited so the public site stays small.
  {
    path: '/admin',
    lazy: () => import('./admin/AdminRoot').then((m) => ({ Component: m.AdminRoot })),
    children: [
      {
        path: 'login',
        lazy: () => import('./admin/LoginPage').then((m) => ({ Component: m.LoginPage })),
      },
      {
        lazy: () => import('./admin/AdminLayout').then((m) => ({ Component: m.AdminLayout })),
        children: [
          {
            index: true,
            lazy: () =>
              import('./admin/overview/OverviewPage').then((m) => ({ Component: m.OverviewPage })),
          },
          {
            path: 'roster',
            lazy: () =>
              import('./admin/schedule/RosterPage').then((m) => ({ Component: m.RosterPage })),
          },
          {
            path: 'jobs',
            lazy: () => import('./admin/jobs/JobsPage').then((m) => ({ Component: m.JobsPage })),
          },
          {
            path: 'jobs/new',
            lazy: () =>
              import('./admin/jobs/JobFormPage').then((m) => ({ Component: m.JobFormPage })),
          },
          {
            path: 'jobs/:id',
            lazy: () =>
              import('./admin/jobs/JobDetailPage').then((m) => ({ Component: m.JobDetailPage })),
          },
          {
            path: 'jobs/:id/edit',
            lazy: () =>
              import('./admin/jobs/JobFormPage').then((m) => ({ Component: m.JobFormPage })),
          },
          {
            path: 'applications',
            lazy: () =>
              import('./admin/applications/ApplicationsPage').then((m) => ({
                Component: m.ApplicationsPage,
              })),
          },
          {
            path: 'candidates',
            lazy: () =>
              import('./admin/candidates/CandidatesPage').then((m) => ({
                Component: m.CandidatesPage,
              })),
          },
          {
            path: 'candidates/new',
            lazy: () =>
              import('./admin/candidates/CandidateFormPage').then((m) => ({
                Component: m.CandidateFormPage,
              })),
          },
          {
            path: 'candidates/:id',
            lazy: () =>
              import('./admin/candidates/CandidatePage').then((m) => ({
                Component: m.CandidatePage,
              })),
          },
          {
            path: 'candidates/:id/edit',
            lazy: () =>
              import('./admin/candidates/CandidateFormPage').then((m) => ({
                Component: m.CandidateFormPage,
              })),
          },
          {
            path: 'companies',
            lazy: () =>
              import('./admin/companies/CompaniesPage').then((m) => ({
                Component: m.CompaniesPage,
              })),
          },
          {
            path: 'companies/:id',
            lazy: () =>
              import('./admin/companies/CompanyPage').then((m) => ({ Component: m.CompanyPage })),
          },
          {
            path: 'requests',
            lazy: () =>
              import('./admin/inbox/RequestsPage').then((m) => ({ Component: m.RequestsPage })),
          },
          {
            path: 'messages',
            lazy: () =>
              import('./admin/inbox/MessagesPage').then((m) => ({ Component: m.MessagesPage })),
          },
          {
            path: 'reports',
            lazy: () =>
              import('./admin/reports/ReportsPage').then((m) => ({ Component: m.ReportsPage })),
          },
          {
            path: 'staff',
            lazy: () => import('./admin/staff/StaffPage').then((m) => ({ Component: m.StaffPage })),
          },
          {
            path: 'activity',
            lazy: () =>
              import('./admin/activity/ActivityPage').then((m) => ({ Component: m.ActivityPage })),
          },
          {
            path: 'settings',
            lazy: () =>
              import('./admin/settings/SettingsPage').then((m) => ({ Component: m.SettingsPage })),
          },
          {
            path: 'account',
            lazy: () =>
              import('./admin/account/AccountPage').then((m) => ({ Component: m.AccountPage })),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
