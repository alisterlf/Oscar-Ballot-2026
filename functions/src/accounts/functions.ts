import { logger } from 'firebase-functions';
import { HttpsError, onCall } from 'firebase-functions/https';
import { onSchedule } from 'firebase-functions/scheduler';
import { DEFAULTS } from '../defaults.ts';
import * as accounts from './accounts.ts';
import { googlePeople } from './google-people.ts';

/**
 * It can erase people, and add to the list of deleted accounts, but not read the copies.
 * Google Cloud Scheduler refuses the short form, "erase-accounts@".
 */
const serviceAccount = 'erase-accounts@alister-ballot.iam.gserviceaccount.com';

/** Erases whoever is calling, at once and with no undo. */
export const eraseAccount = onCall({ ...DEFAULTS, serviceAccount }, async ({ auth }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Nobody is signed in');
  await accounts.eraseAccount(auth.uid, googlePeople());
  logger.info('Erased one account');
});

export const cleanUpAccounts = onSchedule({ ...DEFAULTS, serviceAccount, schedule: '0 4 * * *', timeZone: 'America/Sao_Paulo', timeoutSeconds: 540 }, async () => {
  const { neverJoined, leftBehind } = await accounts.cleanUp(googlePeople(), new Date());
  logger.info(`Erased ${neverJoined} who never finished joining and ${leftBehind} left without a sign-in record`);
});
