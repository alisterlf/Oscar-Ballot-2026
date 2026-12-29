import { initializeApp } from 'firebase-admin/app';

initializeApp();

export { cleanUpAccounts, eraseAccount } from './accounts/functions.ts';
export { everyFiveMinutes } from './clock/functions.ts';
export { groups } from './groups/functions.ts';
export { decideAboutPeople, join } from './people/functions.ts';
export { enterWinners } from './points/functions.ts';
