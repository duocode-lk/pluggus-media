import { SERVICE_NEEDS, type ServiceNeed } from '../shared/constants';

/** True when v is one of the company form's "What do you need?" values. */
export const isServiceNeed = (v: string | null): v is ServiceNeed => !!v && v in SERVICE_NEEDS;
