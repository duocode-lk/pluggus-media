import type { IconName } from '../components/Icon';
import type { Permission } from '../shared/permissions';

export interface AdminNavItem {
  to: string;
  label: string;
  icon: IconName;
  permission: Permission;
  /** Match only this exact path (for the overview at /admin). */
  end?: boolean;
}

/** Dashboard screens, in sidebar order. Each milestone adds its screens here. */
export const ADMIN_NAV: AdminNavItem[] = [
  { to: '/admin', label: 'Overview', icon: 'grid', permission: 'overview.view', end: true },
  { to: '/admin/roster', label: 'Today', icon: 'calendar', permission: 'attendance.mark' },
  { to: '/admin/jobs', label: 'Jobs', icon: 'briefcase', permission: 'jobs.manage' },
  {
    to: '/admin/applications',
    label: 'Applications',
    icon: 'list',
    permission: 'applications.manage',
  },
  { to: '/admin/candidates', label: 'Candidates', icon: 'person', permission: 'candidates.view' },
  { to: '/admin/companies', label: 'Companies', icon: 'building', permission: 'companies.view' },
  { to: '/admin/requests', label: 'Requests', icon: 'inbox', permission: 'requests.view' },
  { to: '/admin/messages', label: 'Messages', icon: 'chat', permission: 'requests.view' },
];

/** How many screens fit in the phone tab bar before the rest move under "More". */
export const PHONE_TABS = 4;
