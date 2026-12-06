import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { type ApiError, apiFetch } from '../../lib/api';
import type { CompanyKind } from '../../shared/admin';
import type { Role } from '../../shared/permissions';
import { ADMIN_KEY } from '../useAuth';
import { useToast } from './toastContext';

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}
export interface StaffOption {
  id: string;
  name: string;
  role: Role;
}
export interface CompanyOption {
  id: string;
  name: string;
  kind: CompanyKind;
  industry: string | null;
}

/** "?a=1&b=x" from the non-empty values. */
export function qs(params: Record<string, string | number | undefined | null>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : '';
}

/** JSON request to the staff API. */
export const send = <T = unknown>(
  path: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown,
) =>
  apiFetch<T>(`/admin${path}`, {
    method,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });

export const useAdminQuery = <T>(path: string, enabled = true) =>
  useQuery<T, ApiError>({
    queryKey: [ADMIN_KEY, path],
    queryFn: () => apiFetch<T>(`/admin${path}`),
    enabled,
  });

/**
 * A change to staff data: on success every dashboard query is refreshed and a toast says so;
 * on failure the server's message is shown (field errors are left to the form). `gone` is the path
 * of a record the change deletes: its page is not reloaded, since it would only answer 404.
 */
export function useAdminMutation<V, R = unknown>(
  fn: (vars: V) => Promise<R>,
  success?: string | ((r: R) => string),
  gone?: string,
) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation<R, ApiError, V>({
    mutationFn: fn,
    onSuccess: async (r) => {
      const isGone = (path: unknown) =>
        gone !== undefined &&
        typeof path === 'string' &&
        (path === gone || path.startsWith(`${gone}/`));
      await qc.invalidateQueries({
        queryKey: [ADMIN_KEY],
        predicate: (q) => !isGone(q.queryKey[1]),
      });
      if (success) toast(typeof success === 'string' ? success : success(r));
    },
    onError: (e) => {
      if (!e.fields) toast(e.message, 'error');
    },
  });
}

/**
 * List filters kept in the address bar, so a filtered list can be bookmarked or shared and
 * survives going back. Changing a filter goes back to page 1.
 */
export function useListParams<K extends string>(keys: readonly K[]) {
  const [search, setSearch] = useSearchParams();
  const values = Object.fromEntries(keys.map((k) => [k, search.get(k) ?? ''])) as Record<K, string>;
  const page = Math.max(1, Number(search.get('page')) || 1);
  const set = (patch: Partial<Record<K | 'page', string | number>>) => {
    const next = new URLSearchParams(search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === '' || v === undefined || (k === 'page' && v === 1)) next.delete(k);
      else next.set(k, String(v));
    }
    if (!('page' in patch)) next.delete('page');
    setSearch(next, { replace: true });
  };
  return { values, page, set };
}

export const useStaffOptions = () => useAdminQuery<StaffOption[]>('/staff/options');
export const useCompanyOptions = (enabled = true) =>
  useAdminQuery<CompanyOption[]>('/companies/options', enabled);
