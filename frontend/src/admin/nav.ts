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
];
