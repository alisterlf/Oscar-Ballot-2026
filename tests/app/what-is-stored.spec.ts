import type { CollectionReference, DocumentReference, Firestore } from '@google-cloud/firestore';
import { expect, test } from '@playwright/test';
import { STORED } from '../../functions/src/accounts/stored';
import { openDatabase } from '../../load/database';

/** Every collection that has something in it, such as "users" or "groups/members". */
async function collectionsIn(parent: Firestore | DocumentReference, path = ''): Promise<Set<string>> {
  const found = new Set<string>();
  for (const collection of (await parent.listCollections()) as CollectionReference[]) {
    found.add(`${path}${collection.id}`);
    for (const document of await collection.listDocuments()) {
      for (const inside of await collectionsIn(document, `${path}${collection.id}/`)) found.add(inside);
    }
  }
  return found;
}

// The access rules only show what the app can touch. This also finds what only the server saves.
test('everything these tests saved is on the list of what the database holds about people', async () => {
  const database = openDatabase('demo-awards-ballot');
  const saved = [...(await collectionsIn(database))];
  await database.terminate();
  expect(saved).toContain('users');
  const missing = saved.filter((collection) => !(collection in STORED));
  expect(missing, 'Say in functions/src/accounts/stored.ts how to erase a person from these').toEqual([]);
});
