/**
 * Who may do what. The API checks these on every staff route (requirePermission); the dashboard
 * uses the same map to hide what a role can't use. Mirrors the table in docs/PLAN.md.
 */

export const ROLES = {
  OWNER: 'Owner',
  MANAGER: 'Manager',
  RECRUITER: 'Recruiter',
  COORDINATOR: 'Coordinator',
} as const;
export type Role = keyof typeof ROLES;

export const PERMISSIONS = [
  'overview.view',
  'jobs.manage',
  'applications.manage',
  'candidates.view',
  'candidates.edit',
  'files.download',
  'assignments.manage',
  'attendance.mark',
  'pay.approve',
  'requests.view',
  'requests.manage',
  'companies.view',
  'companies.manage',
  'reports.all',
  'reports.ownJobs',
  'staff.manage',
  'activity.view',
  'settings.view',
  'settings.manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const RECRUITER: Permission[] = [
  'overview.view',
  'jobs.manage',
  'applications.manage',
  'candidates.view',
  'candidates.edit',
  'files.download',
  'requests.view',
  'requests.manage',
  'companies.view',
  'companies.manage',
  'reports.all',
];

const COORDINATOR: Permission[] = [
  'overview.view',
  'jobs.manage',
  'candidates.view',
  'candidates.edit',
  'files.download',
  'assignments.manage',
  'attendance.mark',
  'requests.view',
  'companies.view',
  'reports.ownJobs',
];

/** The owner can do everything; a manager everything except staff users and changing settings. */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  MANAGER: PERMISSIONS.filter((p) => p !== 'staff.manage' && p !== 'settings.manage'),
  RECRUITER,
  COORDINATOR,
};

export const can = (role: Role, permission: Permission): boolean =>
  ROLE_PERMISSIONS[role].includes(permission);
