import type { Firestore } from '@google-cloud/firestore';
import { databaseGroups } from '../groups/database-groups.ts';
import { leaveAll } from '../groups/groups.ts';
import { databasePoints } from '../points/database-points.ts';
import { countEverythingAgain } from '../points/points.ts';

type Erase = (database: Firestore, id: string) => Promise<unknown>;

/**
 * Every collection in the database, and how to erase one person from it. This is the only place
 * that knows, so whoever adds a collection adds a line here. A test fails until they do.
 *
 * - A collection inside another one is written like "groups/members".
 * - Say what blocking does to it too, in ../people/blocking.ts.
 * - Each step has to work when it is repeated, and when there is nothing to erase.
 * - The access rules of a new collection should only let people write while they have a Profile.
 *   Otherwise a phone that is still signed in could save something after the account is erased.
 * - Add what people lose to `eraseAccount.lost` in public/i18n, in both languages.
 */
export const STORED: Record<string, Erase | 'nothing about people'> = {
  editions: 'nothing about people',
  'editions/ballots': eraseInEditions('ballots'),
  'editions/progress': eraseInEditions('progress'),
  'editions/watched': eraseInEditions('watched'),
  nominees: 'nothing about people',
  images: 'nothing about people',
  // Without names, so they stay as they are.
  totals: 'nothing about people',
  cards: (database, id) => database.doc(`cards/${id}`).delete(),
  // A Group they run passes on, with a new link. The ones that nobody else is in are erased.
  groups: (database, id) => leaveAll(id, databaseGroups(database)),
  // They only lead to a Group, and go with it.
  invites: 'nothing about people',

  // After the card and the Groups. Everyone below moves up, and a count that was still running cannot bring the person back.
  'editions/leaderboards': (database) => countEverythingAgain(databasePoints(database)),
  'editions/places': eraseInEditions('places'),
  'editions/counts': 'nothing about people',

  // Last: while the Profile is there, the app still opens for the person, who can try again.
  users: (database, id) => database.recursiveDelete(database.doc(`users/${id}`)),
};

/** For what each person has one of in every Edition, under their own id. */
function eraseInEditions(collection: string): Erase {
  return async (database, id) => {
    const editions = await database.collection('editions').listDocuments();
    await Promise.all(editions.map((edition) => edition.collection(collection).doc(id).delete()));
  };
}

export async function eraseData(database: Firestore, id: string): Promise<void> {
  const steps = Object.values(STORED).filter((erase) => erase !== 'nothing about people');
  // Twice, because another phone of theirs can save something until the Profile is gone.
  for (const erase of [...steps, ...steps]) await erase(database, id);
}
