import { Router } from 'express';
import { formLimiter } from '../../lib/rate-limit.js';
import { checkedFile, formUpload } from '../../lib/uploads.js';
import {
  createMessage,
  createServiceRequest,
  registerPromoter,
  submitApplication,
} from '../../services/intake.js';
import {
  applicationSchema,
  messageSchema,
  registrationSchema,
  serviceRequestSchema,
} from '../../shared/schemas.js';

/** The four public forms. Each needs consent; replies say only that it was received. */
export const formsRouter = Router();
formsRouter.use(
  ['/applications', '/candidates/register', '/service-requests', '/messages'],
  formLimiter,
);

formsRouter.post('/applications', formUpload('cv'), async (req, res) => {
  const input = applicationSchema.parse(req.body);
  const cv = await checkedFile(req, 'cv');
  const { alreadyApplied } = await submitApplication(input, cv);
  res.status(alreadyApplied ? 200 : 201).json({ ok: true, alreadyApplied });
});

formsRouter.post('/candidates/register', formUpload('photo'), async (req, res) => {
  const input = registrationSchema.parse(req.body);
  const photo = await checkedFile(req, 'photo');
  const { updated } = await registerPromoter(input, photo);
  res.status(updated ? 200 : 201).json({ ok: true, updated });
});

formsRouter.post('/service-requests', async (req, res) => {
  await createServiceRequest(serviceRequestSchema.parse(req.body));
  res.status(201).json({ ok: true });
});

formsRouter.post('/messages', async (req, res) => {
  await createMessage(messageSchema.parse(req.body));
  res.status(201).json({ ok: true });
});
