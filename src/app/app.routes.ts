import { Routes } from '@angular/router';
import { Start } from './start/start';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Start },
  { path: 'category/:category', component: Start },
  { path: 'admin/people', loadComponent: async () => (await import('./people/people-page')).PeoplePage },
  { path: 'admin/winners', loadComponent: async () => (await import('./winners/winners-page')).WinnersPage },
  { path: 'admin/winners/:category', loadComponent: async () => (await import('./winners/winner-page')).WinnerPage },
  { path: 'category/:category/:nominee', component: Start },
  { path: 'films', component: Start, data: { tab: 'films' } },
  { path: 'ballots', component: Start, data: { tab: 'ballots' } },
  { path: 'ballots/:person', component: Start },
  { path: 'groups', component: Start, data: { tab: 'groups' } },
  { path: 'groups/:group', loadComponent: async () => (await import('./groups/group-page')).GroupPage },
  { path: 'invite/:token', loadComponent: async () => (await import('./groups/invite-page')).InvitePage },
  { path: 'leaderboard', component: Start, data: { tab: 'leaderboard' } },
  { path: 'privacy', loadComponent: async () => (await import('./privacy/privacy')).Privacy },
  { path: 'nominees/:edition', loadComponent: async () => (await import('./nominees/nominees')).Nominees },
  { path: '**', redirectTo: '' },
];
