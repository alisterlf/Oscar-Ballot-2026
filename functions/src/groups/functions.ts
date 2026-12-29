import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { type FunctionsErrorCode, HttpsError, onCall } from 'firebase-functions/https';
import { DEFAULTS } from '../defaults.ts';
import { databasePoints } from '../points/database-points.ts';
import { countEverythingAgain } from '../points/points.ts';
import { databaseGroups } from './database-groups.ts';
import * as rules from './groups.ts';

/** The same as in ../people/functions.ts. It can read, save and erase documents, and nothing else. */
const serviceAccount = 'game-server@alister-ballot.iam.gserviceaccount.com';

type Asked = Record<'group' | 'person' | 'token' | 'edition' | 'name', unknown>;

const ACTIONS = new Map<unknown, (by: string, asked: Asked, groups: rules.Groups) => Promise<unknown>>([
  ['create', (by, { name }, groups) => rules.create(by, name, groups)],
  ['open', (by, { group, edition }, groups) => rules.open(by, id(group), id(edition), groups)],
  ['open-invite', (by, { token }, groups) => rules.openInvite(by, id(token), groups)],
  ['join', (by, { token }, groups) => rules.join(by, id(token), groups)],
  ['leave', (by, { group }, groups) => rules.leave(by, id(group), groups)],
  ['rename', (by, { group, name }, groups) => rules.rename(by, id(group), name, groups)],
  ['replace-invite', (by, { group }, groups) => rules.replaceInvite(by, id(group), groups)],
  ['remove', (by, { group, person }, groups) => rules.remove(by, id(group), id(person), groups)],
]);

/** They change who is in a Group, so its Leaderboard is made again. Repeating one that failed halfway finishes that too. */
const CHANGE_MEMBERS = ['create', 'join', 'leave', 'remove'];

/**
 * Everything the app asks about Groups, for whoever is calling. It is one function, and not one for each action, so
 * that only the first request of a visit waits for it to start.
 */
export const groups = onCall({ ...DEFAULTS, serviceAccount }, async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Nobody is signed in');
  const act = ACTIONS.get(data?.action);
  if (!act) throw new HttpsError('invalid-argument', `Expected one of: ${[...ACTIONS.keys()].join(', ')}`);
  try {
    const database = getFirestore();
    const answer = await act(auth.uid, data, databaseGroups(database));
    if (CHANGE_MEMBERS.includes(data.action)) await countEverythingAgain(databasePoints(database));
    logger.info(`Groups: ${data.action}`);
    return answer;
  } catch (error) {
    if (error instanceof rules.Refused) throw new HttpsError(CODES[error.reason], error.reason);
    throw error;
  }
});

/** The app tells a refusal from a failure by its code. */
const CODES: Record<rules.Refused['reason'], FunctionsErrorCode> = {
  invalid: 'invalid-argument',
  'not-approved': 'permission-denied',
  'not-found': 'not-found',
  'not-owner': 'permission-denied',
};

/** Part of an address in the database, so it cannot have a "/". */
function id(value: unknown): string {
  if (typeof value !== 'string' || !/^[\w-]{1,128}$/.test(value)) throw new HttpsError('invalid-argument', 'Expected an id');
  return value;
}
