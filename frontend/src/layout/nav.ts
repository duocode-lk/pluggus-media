/** Main navigation. `section` is the matching section id on the home page. */
export const NAV = [
  { to: '/about', label: 'About', section: 'about' },
  { to: '/services', label: 'Services', section: 'services' },
  { to: '/jobs', label: 'Find jobs', section: 'jobs' },
  { to: '/join', label: 'Join our team', section: 'join' },
  { to: '/companies', label: 'For companies', section: 'companies' },
  { to: '/events', label: 'Events', section: 'events' },
  { to: '/contact', label: 'Contact', section: 'contact' },
] as const;
