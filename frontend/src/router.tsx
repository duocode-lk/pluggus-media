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
]);
