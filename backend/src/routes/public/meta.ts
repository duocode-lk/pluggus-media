import { Router } from 'express';
import {
  AVAILABILITY,
  BUDGET_RANGES,
  DISTRICTS,
  DURATIONS,
  GENDERS,
  INTERESTS,
  JOB_TYPES,
  LANGUAGES,
  PAY_BASES,
  SENDER_TYPES,
  SERVICE_NEEDS,
  UPLOADS,
  WORKING_DAYS,
} from '../../shared/constants.js';

export const metaRouter = Router();

/** Lists and labels for forms and filters (the website also has them built in from shared/). */
metaRouter.get('/meta', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({
    districts: DISTRICTS,
    jobTypes: JOB_TYPES,
    durations: DURATIONS,
    payBases: PAY_BASES,
    workingDays: WORKING_DAYS,
    availability: AVAILABILITY,
    interests: INTERESTS,
    languages: LANGUAGES,
    genders: GENDERS,
    serviceNeeds: SERVICE_NEEDS,
    budgetRanges: BUDGET_RANGES,
    senderTypes: SENDER_TYPES,
    uploads: UPLOADS,
  });
});
