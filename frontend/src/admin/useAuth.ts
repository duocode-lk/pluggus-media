import { createContext, useContext } from 'react';
import type { Permission, Role } from '../shared/permissions';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions: Permission[];
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: StaffUser;
}

export type AuthStatus = 'signed-out' | 'loading' | 'signed-in' | 'error';

export interface Auth {
  status: AuthStatus;
  user: StaffUser | null;
  login: (email: string, password: string, remember: boolean) => Promise<StaffUser>;
  logout: () => Promise<void>;
  can: (permission: Permission) => boolean;
  retry: () => void;
}

export const AuthContext = createContext<Auth | null>(null);

/** Query keys for staff data start with this, so signing out can drop all of it. */
export const ADMIN_KEY = 'admin';

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}

/** Only follow ?next= to dashboard pages, never to another site. */
export const safeNext = (next: string | null) =>
  next && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin';
