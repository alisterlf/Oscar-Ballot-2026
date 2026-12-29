import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { type FunctionsErrorCode, HttpsError, onCall } from 'firebase-functions/https';
import { DEFAULTS } from '../defaults.ts';
import { databasePeople } from './database-people.ts';
import * as people from './people.ts';

/** It can read, save and erase documents. It cannot reach the sign-in records or the copies. */
const serviceAccount = 'game-server@alister-ballot.iam.gserviceaccount.com';

/** Makes whoever is calling a Pending User. */
export const join = onCall({ ...DEFAULTS, serviceAccount }, async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Nobody is signed in');
  const { email, picture } = auth.token;
  if (!email) throw new HttpsError('failed-precondition', 'The sign-in has no email');
  const google = { email, photoUrl: picture ?? null };
  await answering(people.join(auth.uid, { displayName: data?.displayName, language: data?.language }, google, databasePeople(getFirestore()), new Date()));
});

const DECISIONS = new Map<unknown, typeof people.block>([
  ['approve', people.approve],
  ['unblock', people.unblock],
  ['block', people.block],
  ['make-scorekeeper', people.makeScorekeeper],
  ['remove-scorekeeper', people.removeScorekeeper],
]);

/** For the Admin: lets people in or back in, turns them down or shuts them out, and picks or removes Scorekeepers. */
export const decideAboutPeople = onCall({ ...DEFAULTS, serviceAccount, timeoutSeconds: 120 }, async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Nobody is signed in');
  const { ids, decision } = data ?? {};
  const act = DECISIONS.get(decision);
  if (!act || !isListOfIds(ids)) throw new HttpsError('invalid-argument', 'Expected some ids and a decision');
  await answering(act(ids, auth.uid, databasePeople(getFirestore()), new Date()));
  logger.info(`${decision}: ${ids.length}`);
});

function isListOfIds(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 200 && value.every((id) => typeof id === 'string' && /^[\w-]{1,128}$/.test(id));
}

const CODES: Record<people.Refused['reason'], FunctionsErrorCode> = {
  full: 'resource-exhausted',
  invalid: 'invalid-argument',
  'not-admin': 'permission-denied',
};

/** The app tells a refusal from a failure by its code. */
async function answering(work: Promise<void>): Promise<void> {
  try {
    await work;
  } catch (error) {
    if (error instanceof people.Refused) throw new HttpsError(CODES[error.reason], error.reason);
    throw error;
  }
}
