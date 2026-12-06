import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/errors.js';
import { getAllSettings } from '../../services/settings.js';
import { SETTING_INPUTS, type SettingKey } from '../../shared/admin.js';
import { audit } from './util.js';

/** Contact details, social links, privacy notice, Facebook Page and default rates. */
export const settingsAdminRouter = Router();

settingsAdminRouter.get('/settings', requirePermission('settings.view'), async (_req, res) => {
  res.json(await getAllSettings(prisma));
});

/** Default rates for the job form. */
settingsAdminRouter.get(
  '/settings/pay-defaults',
  requirePermission('jobs.manage'),
  async (_req, res) => {
    res.json((await getAllSettings(prisma)).payDefaults);
  },
);

settingsAdminRouter.put(
  '/settings/:key',
  requirePermission('settings.manage'),
  async (req, res) => {
    const k = z
      .enum(Object.keys(SETTING_INPUTS) as [SettingKey, ...SettingKey[]])
      .safeParse(req.params.key);
    if (!k.success) throw new HttpError(404, 'NOT_FOUND', 'Setting not found');
    const value = SETTING_INPUTS[k.data].parse(req.body) as Prisma.InputJsonValue;
    const before = await prisma.setting.findUnique({ where: { key: k.data } });
    await prisma.$transaction(async (tx) => {
      await tx.setting.upsert({
        where: { key: k.data },
        create: { key: k.data, value },
        update: { value },
      });
      await audit(tx, req, 'Setting', k.data, 'UPDATE', before?.value, value);
    });
    res.json(value);
  },
);
