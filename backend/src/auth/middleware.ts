import type { RequestHandler } from 'express';
import { prisma } from '../db.js';
import { HttpError } from '../lib/errors.js';
import { can, type Permission, type Role } from '../shared/permissions.js';
import { readToken } from './tokens.js';

export interface StaffContext {
  id: string;
  name: string;
  email: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** The signed-in staff member, set by requireAuth. */
      staff?: StaffContext;
    }
  }
}

const signedOut = () =>
  new HttpError(401, 'UNAUTHENTICATED', 'Your session has ended. Please sign in again.');

/**
 * Needs "Authorization: Bearer <token>" for an active staff user whose tokenVersion still
 * matches. The user is read on every request, so deactivation and logout take effect at once.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  const claims = scheme === 'Bearer' && token ? readToken(token) : null;
  if (!claims) throw signedOut();
  const user = await prisma.staffUser.findUnique({
    where: { id: claims.sub },
    select: { id: true, name: true, email: true, role: true, active: true, tokenVersion: true },
  });
  if (!user || !user.active || user.tokenVersion !== claims.ver) throw signedOut();
  req.staff = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
};

/** 403 unless the signed-in role has this permission. Use after requireAuth. */
export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (!req.staff) throw signedOut();
    if (!can(req.staff.role, permission)) {
      throw new HttpError(
        403,
        'FORBIDDEN',
        "Your role can't do this. Ask the owner if you need access.",
      );
    }
    next();
  };

/** The signed-in staff member inside a route behind requireAuth. */
export function staffOf(req: Express.Request): StaffContext {
  if (!req.staff) throw signedOut();
  return req.staff;
}
