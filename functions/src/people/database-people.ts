import { type DocumentData, type Firestore, Timestamp, type Transaction } from 'firebase-admin/firestore';
import { databasePoints } from '../points/database-points.ts';
import { countEverythingAgain } from '../points/points.ts';
import { changeOthers } from './blocking.ts';
import type { People, Profile, Records } from './people.ts';

export function databasePeople(database: Firestore): People {
  return {
    together: (work) => database.runTransaction((transaction) => work(records(database, transaction))),
    changeOthers: (id, blocked) => changeOthers(database, id, blocked),
    countAgain: () => countEverythingAgain(databasePoints(database)),
  };
}

function records(database: Firestore, transaction: Transaction): Records {
  const users = database.collection('users');
  const cards = database.collection('cards');

  return {
    async waiting() {
      const counted = await transaction.get(users.where('approval', '==', 'pending').count());
      return counted.data().count;
    },
    async admins() {
      const found = await transaction.get(users.where('role', '==', 'admin').select());
      return found.docs.map(({ id }) => id);
    },
    async profile(id) {
      const profile = (await transaction.get(users.doc(id))).data();
      return profile ? withDates(profile) : null;
    },
    createProfile: (id, profile) => void transaction.create(users.doc(id), { ...profile }),
    changeProfile: (id, changes) => void transaction.update(users.doc(id), { ...changes }),
    saveCard: (id, card) => void transaction.set(cards.doc(id), { ...card }),
    removeCard: (id) => void transaction.delete(cards.doc(id)),
  };
}

function withDates(data: DocumentData): Profile {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value instanceof Timestamp ? value.toDate() : value])) as unknown as Profile;
}
