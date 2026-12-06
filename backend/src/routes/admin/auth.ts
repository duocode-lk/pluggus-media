import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, staffOf } from '../../auth/middleware.js';
import { checkPassword, hashPassword } from '../../auth/passwords.js';
import { signToken } from '../../auth/tokens.js';
import { prisma } from '../../db.js';
import { HttpError } from '../../lib/errors.js';
import { loginLimiter } from '../../lib/rate-limit.js';
import { logActivity } from '../../services/activity.js';
import { passwordChange } from '../../shared/admin.js';
import { ROLE_PERMISSIONS, type Role } from '../../shared/permissions.js';

export const authRouter = Router();

const loginBody = z.object({
  email: z.string().trim().toLowerCase().max(200).pipe(z.email('Enter your email address')),
  password: z.string().min(1, 'Enter your password').max(200),
  remember: z.boolean().default(false),
});

/** What the dashboard needs to know about the signed-in person. */
const profile = (u: { id: string; name: string; email: string; role: Role }) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  permissions: ROLE_PERMISSIONS[u.role],
});

const badLogin = () => new HttpError(401, 'INVALID_LOGIN', 'That email and password don’t match.');

authRouter.post('/auth/login', loginLimiter, async (req, res) => {
  const { email, password, remember } = loginBody.parse(req.body);
  const user = await prisma.staffUser.findUnique({ where: { email } });
  const ok = await checkPassword(password, user?.passwordHash);
  if (!user || !ok) throw badLogin();
  if (!user.active) {
    throw new HttpError(
      403,
      'ACCOUNT_DISABLED',
      'This account has been switched off. Ask the owner.',
    );
  }
  const session = signToken({ sub: user.id, ver: user.tokenVersion }, remember);
  await prisma.$transaction([
    prisma.staffUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    logActivity(prisma, {
      staffUserId: user.id,
      entity: 'StaffUser',
      entityId: user.id,
      action: 'LOGIN',
      ip: req.ip,
    }),
  ]);
  res.json({ ...session, user: profile(user) });
});

authRouter.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: profile(staffOf(req)) });
});

/** Signs out everywhere: bumping tokenVersion makes every earlier token invalid. */
authRouter.post('/auth/logout', requireAuth, async (req, res) => {
  const staff = staffOf(req);
  await prisma.$transaction([
    prisma.staffUser.update({ where: { id: staff.id }, data: { tokenVersion: { increment: 1 } } }),
    logActivity(prisma, {
      staffUserId: staff.id,
      entity: 'StaffUser',
      entityId: staff.id,
      action: 'LOGOUT',
      ip: req.ip,
    }),
  ]);
  res.status(204).end();
});

/**
 * Changes your own password. Every session ends (this one too), so a password someone else knew
 * stops working everywhere; the dashboard sends you to sign in again.
 */
authRouter.post('/auth/password', requireAuth, loginLimiter, async (req, res) => {
  const v = passwordChange.parse(req.body);
  const staff = staffOf(req);
  const user = await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } });
  if (!(await checkPassword(v.current, user.passwordHash))) {
    throw new HttpError(400, 'WRONG_PASSWORD', 'Your current password is not right.', {
      current: 'This is not your current password',
    });
  }
  await prisma.$transaction([
    prisma.staffUser.update({
      where: { id: staff.id },
      data: { passwordHash: await hashPassword(v.next), tokenVersion: { increment: 1 } },
    }),
    logActivity(prisma, {
      staffUserId: staff.id,
      entity: 'StaffUser',
      entityId: staff.id,
      action: 'CHANGE_PASSWORD',
      ip: req.ip,
    }),
  ]);
  res.status(204).end();
});
