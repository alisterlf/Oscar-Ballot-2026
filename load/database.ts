import { isDeepStrictEqual } from 'node:util';
import { Firestore, Timestamp } from '@google-cloud/firestore';
import type { NomineeList } from '../src/app/nominees/nominee-list.ts';
import type { Images } from './images.ts';

/** Signs in as whoever is running it: GitHub's own identity, or `gcloud auth application-default login`. */
export function openDatabase(project: string): Firestore {
  // Project ids that start with "demo-" only exist in the local test database.
  if (project.startsWith('demo-')) process.env['FIRESTORE_EMULATOR_HOST'] ??= '127.0.0.1:8080';
  return new Firestore({ projectId: project });
}

export async function readNominees(database: Firestore, edition: string): Promise<NomineeList | null> {
  return ((await database.doc(`nominees/${edition}`).get()).data() as NomineeList | undefined) ?? null;
}

/** Saves the whole list in one document. Resolves to false when the database already had the same one. */
export async function saveNominees(database: Firestore, edition: string, list: NomineeList): Promise<boolean> {
  if (isDeepStrictEqual(await readNominees(database, edition), list)) return false;
  await database.doc(`nominees/${edition}`).set({ ...list });
  return true;
}

/** Kept apart from the list, because Firestore erases this document after `expiresAt`. */
export async function saveImages(database: Firestore, edition: string, { films, nominees }: Images, expiresAt: Date): Promise<void> {
  await database.doc(`images/${edition}`).set({ films, nominees, expiresAt: Timestamp.fromDate(expiresAt) });
}
