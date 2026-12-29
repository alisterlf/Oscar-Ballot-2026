import type { Firestore } from '@google-cloud/firestore';

type Erase = (database: Firestore, id: string) => Promise<unknown>;

/**
 * Every collection in the database, and how to erase one person from it. This is the only place
 * that knows, so whoever adds a collection adds a line here. A test fails until they do.
 *
 * - A collection inside another one is written like "groups/members".
 * - Each step has to work when it is repeated, and when there is nothing to erase.
 * - The access rules of a new collection should only let people write while they have a Profile.
 *   Otherwise a phone that is still signed in could save something after the account is erased.
 * - Add what people lose to `eraseAccount.lost` in public/i18n, in both languages.
 */
export const STORED: Record<string, Erase | 'nothing about people'> = {
  editions: 'nothing about people',
  nominees: 'nothing about people',
  images: 'nothing about people',

  // Last: while the Profile is there, the app still opens for the person, who can try again.
  users: (database, id) => database.recursiveDelete(database.doc(`users/${id}`)),
};

export async function eraseData(database: Firestore, id: string): Promise<void> {
  for (const erase of Object.values(STORED)) {
    if (erase !== 'nothing about people') await erase(database, id);
  }
}
