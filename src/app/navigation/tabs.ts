import type { IsActiveMatchOptions } from '@angular/router';

/** The four parts of the app, in the order of the bottom bar. Each icon is drawn on 24 by 24. */
export const TABS = [
  { path: '/', word: 'tabs.ballot', icon: 'M5 3.5h14v17H5zM8.5 12l2.5 2.5 4.5-5' },
  { path: '/films', word: 'tabs.films', icon: 'M3.5 5.5h17v13h-17zM8 5.5v13M16 5.5v13M3.5 12H8M16 12h4.5' },
  {
    path: '/groups',
    word: 'tabs.groups',
    icon: 'M9 11a3.25 3.25 0 1 0 0-6.5A3.25 3.25 0 0 0 9 11ZM3 19.5c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M15.5 4.8a3.25 3.25 0 0 1 0 5.9M17.5 14.3c2.2.7 3.5 2.5 3.5 5.2',
  },
  { path: '/leaderboard', word: 'tabs.leaderboard', icon: 'M9 20V4.5h6V20M9 11H3.5v9h17v-6H15' },
];

/** When the person is in a tab, whatever comes after the "?" in the address. */
export const IN_TAB: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };
