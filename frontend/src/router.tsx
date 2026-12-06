import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/NavProgress';
import { RouteError } from './components/RouteError';
import { SiteLayout } from './layout/SiteLayout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <SiteLayout />,
        errorElement: <RouteError standalone />,
        children: [
          {
            // Errors inside a page keep the header and footer.
            errorElement: <RouteError />,
            children: [
              { path: '/', element: <HomePage /> },
              {
                path: '/about',
                lazy: () => import('./pages/AboutPage').then((m) => ({ Component: m.AboutPage })),
              },
              {
                path: '/services',
                lazy: () =>
                  import('./pages/ServicesPage').then((m) => ({ Component: m.ServicesPage })),
              },
              {
                path: '/jobs',
                lazy: () => import('./pages/JobsPage').then((m) => ({ Component: m.JobsPage })),
              },
              {
                path: '/jobs/:slug',
                lazy: () =>
                  import('./pages/JobDetailPage').then((m) => ({ Component: m.JobDetailPage })),
              },
              {
                path: '/join',
                lazy: () => import('./pages/SectionPages').then((m) => ({ Component: m.JoinPage })),
              },
              {
                path: '/companies',
                lazy: () =>
                  import('./pages/SectionPages').then((m) => ({ Component: m.CompaniesPage })),
              },
              {
                path: '/events',
                lazy: () =>
                  import('./pages/SectionPages').then((m) => ({ Component: m.EventsPage })),
              },
              {
                path: '/contact',
                lazy: () =>
                  import('./pages/SectionPages').then((m) => ({ Component: m.ContactPage })),
              },
              {
                path: '/privacy',
                lazy: () =>
                  import('./pages/PrivacyPage').then((m) => ({ Component: m.PrivacyPage })),
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
      {
        path: '/status',
        errorElement: <RouteError standalone />,
        lazy: () => import('./pages/StatusPage').then((m) => ({ Component: m.StatusPage })),
      },
      {
        path: '/supervisor/:token',
        errorElement: <RouteError standalone />,
        lazy: () => import('./pages/SupervisorPage').then((m) => ({ Component: m.SupervisorPage })),
      },
      // Staff dashboard, loaded only when visited so the public site stays small.
      {
        path: '/admin',
        errorElement: <RouteError standalone />,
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
                // Errors inside a screen keep the sidebar and tabs.
                errorElement: <RouteError />,
                children: [
                  {
                    index: true,
                    lazy: () =>
                      import('./admin/overview/OverviewPage').then((m) => ({
                        Component: m.OverviewPage,
                      })),
                  },
                  {
                    path: 'roster',
                    lazy: () =>
                      import('./admin/schedule/RosterPage').then((m) => ({
                        Component: m.RosterPage,
                      })),
                  },
                  {
                    path: 'jobs',
                    lazy: () =>
                      import('./admin/jobs/JobsPage').then((m) => ({ Component: m.JobsPage })),
                  },
                  {
                    path: 'jobs/new',
                    lazy: () =>
                      import('./admin/jobs/JobFormPage').then((m) => ({
                        Component: m.JobFormPage,
                      })),
                  },
                  {
                    path: 'jobs/:id',
                    lazy: () =>
                      import('./admin/jobs/JobDetailPage').then((m) => ({
                        Component: m.JobDetailPage,
                      })),
                  },
                  {
                    path: 'jobs/:id/edit',
                    lazy: () =>
                      import('./admin/jobs/JobFormPage').then((m) => ({
                        Component: m.JobFormPage,
                      })),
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
                      import('./admin/companies/CompanyPage').then((m) => ({
                        Component: m.CompanyPage,
                      })),
                  },
                  {
                    path: 'requests',
                    lazy: () =>
                      import('./admin/inbox/RequestsPage').then((m) => ({
                        Component: m.RequestsPage,
                      })),
                  },
                  {
                    path: 'messages',
                    lazy: () =>
                      import('./admin/inbox/MessagesPage').then((m) => ({
                        Component: m.MessagesPage,
                      })),
                  },
                  {
                    path: 'reports',
                    lazy: () =>
                      import('./admin/reports/ReportsPage').then((m) => ({
                        Component: m.ReportsPage,
                      })),
                  },
                  {
                    path: 'staff',
                    lazy: () =>
                      import('./admin/staff/StaffPage').then((m) => ({ Component: m.StaffPage })),
                  },
                  {
                    path: 'activity',
                    lazy: () =>
                      import('./admin/activity/ActivityPage').then((m) => ({
                        Component: m.ActivityPage,
                      })),
                  },
                  {
                    path: 'settings',
                    lazy: () =>
                      import('./admin/settings/SettingsPage').then((m) => ({
                        Component: m.SettingsPage,
                      })),
                  },
                  {
                    path: 'account',
                    lazy: () =>
                      import('./admin/account/AccountPage').then((m) => ({
                        Component: m.AccountPage,
                      })),
                  },
                  { path: '*', element: <NotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);
