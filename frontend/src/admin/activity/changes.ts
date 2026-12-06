export interface Change {
  field: string;
  before: string;
  after: string;
}

const show = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'string') return v.length > 80 ? `${v.slice(0, 77)}…` : v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const s = JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 77)}…` : s;
};

/** Bookkeeping fields that change on every save and say nothing to a reader. */
const SKIP = new Set(['id', 'createdAt', 'updatedAt']);

/** Fields that differ between the before and after copies, in a readable form. */
export function changes(before: unknown, after: unknown): Change[] {
  const b = (before && typeof before === 'object' ? before : {}) as Record<string, unknown>;
  const a = (after && typeof after === 'object' ? after : {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => !SKIP.has(k));
  return keys
    .filter((k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]))
    .map((k) => ({ field: k, before: show(b[k]), after: show(a[k]) }));
}

const ENTITY: Record<string, string> = {
  StaffUser: 'staff user',
  PayLine: 'pay',
  ServiceRequest: 'company request',
  CompanyContact: 'company contact',
  CandidateNote: 'candidate note',
  SupervisorLink: 'supervisor link',
  FacebookPost: 'Facebook post',
};
/** "Job" → "job", "ServiceRequest" → "company request". */
export const entityName = (e: string) =>
  ENTITY[e] ?? e.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

/** Actions about the person themself read without the record. */
const SELF: Record<string, string> = {
  LOGIN: 'Signed in',
  LOGOUT: 'Signed out',
  CHANGE_PASSWORD: 'Changed their password',
};
const VERB: Record<string, string> = {
  CREATE: 'Created',
  UPDATE: 'Updated',
  DELETE: 'Deleted',
  APPROVE: 'Approved',
  APPROVE_ATTENDANCE: 'Approved attendance for',
  PAID: 'Marked as paid:',
  CONFIRM: 'Confirmed',
  DUPLICATE: 'Duplicated',
  CREATE_FROM_REQUEST: 'Created from a request:',
  MERGE: 'Merged',
  EXPORT: 'Exported the data of',
  ANONYMISE: 'Deleted the personal data of',
  REPLACE_DAY: 'Replaced for a day:',
  RESET_PASSWORD: 'Reset the password of',
  DEACTIVATE: 'Switched off',
  REACTIVATE: 'Switched back on',
};

/** A log line as a short sentence: "Updated job", "Signed in", "Marked as paid: pay". */
export function describe(action: string, entity: string): string {
  const self = SELF[action];
  if (self) return self;
  const verb = VERB[action] ?? action.charAt(0) + action.slice(1).toLowerCase().replace(/_/g, ' ');
  return `${verb} ${entityName(entity)}`;
}
