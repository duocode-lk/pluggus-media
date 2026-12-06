import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { requirePermission, staffOf } from '../../auth/middleware.js';
import { hashPassword } from '../../auth/passwords.js';
import { prisma } from '../../db.js';
import { HttpError } from '../../lib/errors.js';
import { staffCreate, staffUpdate } from '../../shared/admin.js';
import { audit, found, idOf } from './util.js';

/** Pluggus staff logins (owner only): add, change role, reset password, switch off. */
export const staffRouter = Router();
const canManage = requirePermission('staff.manage');

const PUBLIC = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  active: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

// No 0/O, 1/l/I: the password is read out or typed from a message.
const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** A one-time password like "k7Qm-x3Rt-9wPa-Hn4e" (about 95 bits). */
export const tempPassword = () =>
  Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''),
  ).join('-');

staffRouter.get('/staff', canManage, async (_req, res) => {
  res.json(
    await prisma.staffUser.findMany({
      select: PUBLIC,
      orderBy: [{ active: 'desc' }, { role: 'asc' }, { name: 'asc' }],
    }),
  );
});

staffRouter.post('/staff', canManage, async (req, res) => {
  const v = staffCreate.parse(req.body);
  if (await prisma.staffUser.findUnique({ where: { email: v.email } })) {
    throw new HttpError(409, 'EMAIL_TAKEN', 'Someone already signs in with this email.', {
      email: 'Someone already signs in with this email',
    });
  }
  const password = tempPassword();
  const user = await prisma.$transaction(async (tx) => {
    const u = await tx.staffUser.create({
      data: { ...v, passwordHash: await hashPassword(password) },
      select: PUBLIC,
    });
    await audit(tx, req, 'StaffUser', u.id, 'CREATE', undefined, u);
    return u;
  });
  res.status(201).json({ user, password });
});

/** Refuses changes that would lock everyone out: no owner left, or you switching yourself off. */
async function checkOwnersLeft(id: string, next: { role: string; active: boolean }) {
  if (next.role === 'OWNER' && next.active) return;
  const others = await prisma.staffUser.count({
    where: { role: 'OWNER', active: true, id: { not: id } },
  });
  if (others === 0) {
    throw new HttpError(409, 'LAST_OWNER', 'Keep at least one active owner.');
  }
}

staffRouter.patch('/staff/:id', canManage, async (req, res) => {
  const id = idOf(req);
  const v = staffUpdate.parse(req.body);
  const before = found(
    await prisma.staffUser.findUnique({ where: { id }, select: PUBLIC }),
    'Staff user',
  );
  if (id === staffOf(req).id && (v.role !== before.role || !v.active)) {
    throw new HttpError(409, 'SELF', 'You can’t change your own role or switch yourself off.');
  }
  await checkOwnersLeft(id, v);
  const after = await prisma.$transaction(async (tx) => {
    const u = await tx.staffUser.update({
      where: { id },
      data: { ...v, ...(before.active && !v.active && { tokenVersion: { increment: 1 } }) },
      select: PUBLIC,
    });
    await audit(
      tx,
      req,
      'StaffUser',
      id,
      v.active === before.active ? 'UPDATE' : v.active ? 'REACTIVATE' : 'DEACTIVATE',
      before,
      u,
    );
    return u;
  });
  res.json(after);
});

/** Sets a new one-time password, shown once, and signs the person out everywhere. */
staffRouter.post('/staff/:id/password', canManage, async (req, res) => {
  const id = idOf(req);
  found(await prisma.staffUser.findUnique({ where: { id }, select: { id: true } }), 'Staff user');
  const password = tempPassword();
  await prisma.$transaction(async (tx) => {
    await tx.staffUser.update({
      where: { id },
      data: { passwordHash: await hashPassword(password), tokenVersion: { increment: 1 } },
    });
    await audit(tx, req, 'StaffUser', id, 'RESET_PASSWORD');
  });
  res.json({ password });
});
