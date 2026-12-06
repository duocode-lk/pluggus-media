import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError, apiFetch } from '../lib/api';

/**
 * Sends a public form. With files, the fields go as a JSON "data" part next to the file parts
 * (multipart); without, as plain JSON.
 */
export function postForm<T>(
  path: string,
  data: unknown,
  files?: Record<string, File | null | undefined>,
): Promise<T> {
  const attached = Object.entries(files ?? {}).filter(
    (e): e is [string, File] => e[1] instanceof File,
  );
  if (attached.length === 0) {
    return apiFetch<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  }
  const body = new FormData();
  body.append('data', JSON.stringify(data));
  for (const [name, file] of attached) body.append(name, file);
  return apiFetch<T>(path, { method: 'POST', body });
}

const UNAVAILABLE =
  "We couldn't send this right now. Please try again in a few minutes, or message us on WhatsApp.";

/**
 * Puts server field errors on the matching inputs and returns the message for the form banner.
 */
export function handleSubmitError<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
): string {
  if (!(err instanceof ApiError)) return UNAVAILABLE;
  if (err.code === 'NETWORK') return err.message;
  if (err.fields) {
    for (const [field, message] of Object.entries(err.fields))
      setError(field as Path<T>, { message });
    return 'Please check the highlighted fields.';
  }
  // A plain NOT_FOUND means the API route is missing (old deploy); other 4xx messages are for people.
  if (err.status >= 400 && err.status < 500 && err.code !== 'NOT_FOUND') return err.message;
  return UNAVAILABLE;
}
