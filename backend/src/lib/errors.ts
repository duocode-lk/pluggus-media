import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { logger } from './logger.js';

/** An error with an HTTP status and a stable code, sent to the client as { error: { code, message, fields? } }. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, 'NOT_FOUND', `${what} not found`);

/** Converts zod issues to { "field.path": "message" }, keeping the first message per field. */
export function zodFields(err: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || '_';
    fields[key] ??= issue.message;
  }
  return fields;
}

export const notFoundHandler: RequestHandler = (req, _res, next) =>
  next(new HttpError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION',
        message: 'Please check the highlighted fields',
        fields: zodFields(err),
      },
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, fields: err.fields, details: err.details },
    });
    return;
  }
  // Body parser errors (malformed JSON, too large) carry a status.
  const status = typeof err?.status === 'number' && err.status < 500 ? err.status : 500;
  if (status < 500) {
    res
      .status(status)
      .json({ error: { code: 'BAD_REQUEST', message: err.message ?? 'Bad request' } });
    return;
  }
  (req.log ?? logger).error({ err }, 'Unhandled error');
  res
    .status(500)
    .json({ error: { code: 'INTERNAL', message: 'Something went wrong on our side' } });
};
