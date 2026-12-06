import { describe, expect, it } from 'vitest';
import { can, PERMISSIONS, type Permission, type Role } from '../../src/shared/permissions.js';

/** The brief's table, row by row: OWNER, MANAGER, RECRUITER, COORDINATOR. */
const TABLE: [Permission, string][] = [
  ['overview.view', 'YYYY'],
  ['jobs.manage', 'YYYY'],
  ['applications.manage', 'YYY-'],
  ['candidates.view', 'YYYY'],
  ['candidates.edit', 'YYYY'],
  ['files.download', 'YYYY'],
  ['assignments.manage', 'YY-Y'],
  ['attendance.mark', 'YY-Y'],
  ['pay.approve', 'YY--'],
  ['requests.view', 'YYYY'],
  ['requests.manage', 'YYY-'],
  ['companies.view', 'YYYY'],
  ['companies.manage', 'YYY-'],
  ['reports.all', 'YYY-'],
  ['reports.ownJobs', 'YY-Y'],
  ['staff.manage', 'Y---'],
  ['activity.view', 'YY--'],
  ['settings.view', 'YY--'],
  ['settings.manage', 'Y---'],
];
const ROLES: Role[] = ['OWNER', 'MANAGER', 'RECRUITER', 'COORDINATOR'];

describe('permissions', () => {
  it('covers every permission', () => {
    expect(TABLE.map(([p]) => p).sort()).toEqual([...PERMISSIONS].sort());
  });

  it.each(TABLE)('%s follows the table', (permission, row) => {
    ROLES.forEach((role, i) =>
      expect([role, can(role, permission)]).toEqual([role, row[i] === 'Y']),
    );
  });
});
