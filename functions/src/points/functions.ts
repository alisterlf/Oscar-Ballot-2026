import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { type FunctionsErrorCode, HttpsError, onCall } from 'firebase-functions/https';
import { DEFAULTS } from '../defaults.ts';
import { databasePoints } from './database-points.ts';
import * as points from './points.ts';

/** It can read, save and erase documents. It cannot reach the sign-in records or the copies. */
const serviceAccount = 'game-server@alister-ballot.iam.gserviceaccount.com';

const CODES: Record<points.Refused['reason'], FunctionsErrorCode> = {
  'not-allowed': 'permission-denied',
  'before-lock': 'failed-precondition',
  invalid: 'invalid-argument',
};

/** For the Admin and the Scorekeepers: says who won a Category from now on. It answers once the Leaderboards are saved. */
export const enterWinners = onCall({ ...DEFAULTS, serviceAccount, timeoutSeconds: 120 }, async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Nobody is signed in');
  const { edition, category, winners } = data ?? {};
  const now = new Date();
  try {
    await points.enterWinners({ edition, category, winners }, auth.uid, databasePoints(getFirestore()), now);
  } catch (error) {
    if (error instanceof points.Refused) throw new HttpsError(CODES[error.reason], error.reason);
    throw error;
  }
  logger.info(`${edition}, ${category}: saved, and the points counted in ${Date.now() - +now} ms`);
});
