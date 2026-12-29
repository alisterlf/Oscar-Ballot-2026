import { Routes } from '@angular/router';
import { Start } from './start/start';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: Start },
  { path: 'privacy', loadComponent: async () => (await import('./privacy/privacy')).Privacy },
  { path: 'push-test', loadComponent: async () => (await import('./push-test/push-test')).PushTest },
  { path: '**', redirectTo: '' },
];
