import { Outlet } from 'react-router';
import { AuthProvider } from './auth';
import { ToastProvider } from './ui/Toasts';

/** Everything under /admin shares the signed-in staff member and the toasts. */
export function AdminRoot() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Outlet />
      </ToastProvider>
    </AuthProvider>
  );
}
