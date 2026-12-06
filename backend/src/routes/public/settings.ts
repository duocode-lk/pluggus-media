import { Router } from 'express';
import { prisma } from '../../db.js';
import { getPublicSettings } from '../../services/settings.js';

export const settingsRouter = Router();

settingsRouter.get('/settings/public', async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(await getPublicSettings(prisma));
});
