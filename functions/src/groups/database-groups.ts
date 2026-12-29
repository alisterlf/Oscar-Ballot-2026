import type { Firestore, Transaction } from '@google-cloud/firestore';
import type { Card } from '../people/people.ts';
import type { Group, Groups, Records, Standing } from './groups.ts';

export function databaseGroups(database: Firestore): Groups {
  const readAll = (paths: string[]) => database.getAll(...paths.map((path) => database.doc(path)));

  return {
    together: (work) => database.runTransaction((transaction) => work(records(database, transaction))),
    async groupsOf(person) {
      const found = await groupsOf(database, person).select().get();
      return found.docs.map(({ id }) => id);
    },
    async cardsOf(ids) {
      const cards = await readAll(ids.map((id) => `cards/${id}`));
      return new Map(cards.filter(({ exists }) => exists).map((card) => [card.id, card.data() as Card]));
    },
    async filledBy(ids, edition) {
      const progress = await readAll(ids.map((id) => `editions/${edition}/progress/${id}`));
      return new Map(progress.filter(({ exists }) => exists).map((one) => [one.id, one.get('filled')]));
    },
  };
}

const groupsOf = (database: Firestore, person: string) => database.collection('groups').where('members', 'array-contains', person);

function records(database: Firestore, transaction: Transaction): Records {
  const [users, groups, invites] = [database.collection('users'), database.collection('groups'), database.collection('invites')];

  return {
    standing: async (id) => ((await transaction.get(users.doc(id))).data() as Standing | undefined) ?? null,
    group: async (id) => ((await transaction.get(groups.doc(id))).data() as Group | undefined) ?? null,
    countGroupsOf: async (person) => (await transaction.get(groupsOf(database, person).count())).data().count,
    invitedTo: async (token) => (await transaction.get(invites.doc(token))).get('group') ?? null,
    inviteOf: async (group) => (await transaction.get(invites.where('group', '==', group).limit(1))).docs[0]?.id ?? null,
    remember: (id, remembered) => void transaction.update(users.doc(id), { invites: remembered }),
    saveGroup: (id, group) => void transaction.set(groups.doc(id), { ...group }),
    removeGroup: (id) => void transaction.delete(groups.doc(id)),
    saveInvite: (token, group) => void transaction.create(invites.doc(token), { group }),
    removeInvite: (token) => void transaction.delete(invites.doc(token)),
  };
}
