import { getApp } from 'firebase-admin/app';
import { getAuth, type UserRecord } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import type { People } from './accounts.ts';
import { eraseData } from './stored.ts';

export const DELETED_ACCOUNTS = 'deleted-accounts/';

/** "alister-ballot-backup" on the live project. Tests get another name, so they can never reach the real one. */
export const backupBucket = () => getStorage().bucket(`${getApp().options.projectId}-backup`);

export function googlePeople(): People {
  const auth = getAuth();
  const database = getFirestore();

  return {
    eraseData: (id) => eraseData(database, id),

    async listAsDeleted(id) {
      const entry = backupBucket().file(`${DELETED_ACCOUNTS}${id}`);
      try {
        // Only creates it, because the server may not replace or read what is in the bucket.
        await entry.save('', { resumable: false, preconditionOpts: { ifGenerationMatch: 0 } });
      } catch (error) {
        if (codeOf(error) !== 412) throw error; // 412: already listed.
      }
    },

    async eraseSignIn(id) {
      try {
        await auth.deleteUser(id);
      } catch (error) {
        if (codeOf(error) !== 'auth/user-not-found') throw error;
      }
    },

    async joined() {
      const profiles = await database.collection('users').select().get();
      return profiles.docs.map(({ id }) => id);
    },

    async withCard() {
      const cards = await database.collection('cards').select().get();
      return cards.docs.map(({ id }) => id);
    },

    async signIns() {
      const found: UserRecord[] = [];
      let page: string | undefined;
      do {
        const { users, pageToken } = await auth.listUsers(1000, page);
        found.push(...users);
        page = pageToken;
      } while (page);
      return found.map(({ uid, metadata }) => ({ id: uid, createdAt: new Date(metadata.creationTime) }));
    },

    async joinedAt(id) {
      const profile = await database.doc(`users/${id}`).get();
      if (!profile.exists) return null;
      const joinedAt = profile.get('joinedAt');
      return joinedAt instanceof Timestamp ? joinedAt.toDate() : new Date(0);
    },

    async hasSignIn(id) {
      try {
        await auth.getUser(id);
        return true;
      } catch (error) {
        if (codeOf(error) === 'auth/user-not-found') return false;
        throw error;
      }
    },
  };
}

function codeOf(error: unknown): unknown {
  return (error as { code?: unknown } | null)?.code;
}
