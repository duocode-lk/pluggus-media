import { endSession, getToken } from './session';

/** Base address of the backend, from VITE_API_URL (no trailing slash). */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

/** Error thrown for any failed API call. `code` is 'NETWORK' when the API could not be reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type ErrorBody = {
  error?: { code?: string; message?: string; fields?: Record<string, string>; details?: unknown };
};

/** Calls the API with the staff token (if any); a failed response becomes an ApiError. */
async function request(path: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    const token = getToken();
    res = await fetch(`${API_URL}/api${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK',
      'We could not reach the server. Check your connection and try again.',
    );
  }
  if (!res.ok) {
    const body: unknown = res.headers.get('content-type')?.includes('application/json')
      ? await res.json().catch(() => null)
      : null;
    const e = (body as ErrorBody | null)?.error;
    // The server no longer accepts the login (expired, signed out elsewhere, account switched off).
    if (res.status === 401 && e?.code === 'UNAUTHENTICATED') endSession();
    throw new ApiError(
      res.status,
      e?.code ?? 'HTTP_' + res.status,
      e?.message ?? 'Something went wrong. Please try again.',
      e?.fields,
      e?.details,
    );
  }
  return res;
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await request(path, init);
  const body: unknown = res.headers.get('content-type')?.includes('application/json')
    ? await res.json().catch(() => null)
    : null;
  return body as T;
}

/** Downloads a file the API makes (a CSV export) and saves it under `filename`. */
export async function apiDownload(path: string, filename: string): Promise<void> {
  const blob = await (await request(path, { headers: { Accept: '*/*' } })).blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
