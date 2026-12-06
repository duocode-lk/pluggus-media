import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo, useSyncExternalStore } from 'react';
import { type ApiError, apiFetch } from '../lib/api';
import { endSession, getToken, saveSession, subscribeSession } from '../lib/session';
import { can } from '../shared/permissions';
import {
  ADMIN_KEY,
  type Auth,
  AuthContext,
  type AuthStatus,
  type LoginResponse,
  type StaffUser,
} from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(subscribeSession, getToken);
  const client = useQueryClient();
  const me = useQuery<{ user: StaffUser }, ApiError>({
    queryKey: [ADMIN_KEY, 'me', token],
    queryFn: () => apiFetch('/auth/me'),
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const value = useMemo<Auth>(() => {
    const user = token ? (me.data?.user ?? null) : null;
    const status: AuthStatus = !token
      ? 'signed-out'
      : user
        ? 'signed-in'
        : me.isError
          ? 'error'
          : 'loading';
    return {
      status,
      user,
      can: (p) => (user ? can(user.role, p) : false),
      retry: () => void me.refetch(),
      async login(email, password, remember) {
        const r = await apiFetch<LoginResponse>('/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, remember }),
        });
        client.setQueryData([ADMIN_KEY, 'me', r.token], { user: r.user });
        saveSession(r.token, r.expiresAt, remember);
        return r.user;
      },
      async logout() {
        await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
        endSession();
        client.removeQueries({ queryKey: [ADMIN_KEY] });
      },
    };
  }, [token, me, client]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
