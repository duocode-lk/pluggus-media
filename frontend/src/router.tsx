import { createBrowserRouter } from 'react-router-dom';
import { StatusPage } from './pages/StatusPage';

// Public site and admin routes are added in milestones 3 and 5.
export const router = createBrowserRouter([
  { path: '/', element: <StatusPage /> },
  { path: '/status', element: <StatusPage /> },
]);
