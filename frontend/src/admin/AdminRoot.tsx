import { Outlet } from 'react-router';
import { AuthProvider } from './auth';

/** Everything under /admin shares the signed-in staff member. */
export function AdminRoot() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}
