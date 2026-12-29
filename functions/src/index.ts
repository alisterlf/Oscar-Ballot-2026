import { initializeApp } from 'firebase-admin/app';

initializeApp();

export { cleanUpAccounts, eraseAccount } from './accounts/functions.ts';
