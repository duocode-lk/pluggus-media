import type { Prisma } from '../generated/prisma/client.js';
import type { Db } from './db-types.js';

export interface ActivityInput {
  staffUserId: string | null;
  entity: string;
  entityId: string;
  action: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
}

const json = (v: unknown) =>
  v === undefined || v === null
    ? undefined
    : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue);

/**
 * Records who did what and when, with before/after copies. Call it inside the same transaction
 * as the change so the log and the change are saved together.
 */
export function logActivity(db: Db, a: ActivityInput) {
  return db.activityLog.create({
    data: {
      staffUserId: a.staffUserId,
      entity: a.entity,
      entityId: a.entityId,
      action: a.action,
      before: json(a.before),
      after: json(a.after),
      ip: a.ip ?? null,
    },
  });
}
