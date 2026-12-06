import type { Request } from 'express';
import { z } from 'zod';
import { staffOf } from '../../auth/middleware.js';
import { HttpError } from '../../lib/errors.js';
import { logActivity } from '../../services/activity.js';
import type { Db } from '../../services/db-types.js';

/** The :id route parameter. */
export const idOf = (req: Request, name = 'id') =>
  z.string().min(1).max(40).parse(req.params[name]);

/** Writes an ActivityLog row for the signed-in staff member (call inside the change's transaction). */
export const audit = (
  db: Db,
  req: Request,
  entity: string,
  entityId: string,
  action: string,
  before?: unknown,
  after?: unknown,
) =>
  logActivity(db, {
    staffUserId: staffOf(req).id,
    entity,
    entityId,
    action,
    before,
    after,
    ip: req.ip,
  });

export const notFoundError = (what: string) => new HttpError(404, 'NOT_FOUND', `${what} not found`);

/** Throws 404 when a lookup came back empty. */
export function found<T>(row: T | null | undefined, what: string): T {
  if (!row) throw notFoundError(what);
  return row;
}

/** "q" search text, trimmed; empty means no search. */
export const searchText = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined),
  z.string().max(100).optional(),
);

/** Decimal → number for JSON. */
export const num = (v: { toString(): string } | null | undefined) => (v == null ? null : Number(v));
