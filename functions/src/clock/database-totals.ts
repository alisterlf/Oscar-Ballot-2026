import { type Firestore, Timestamp, type Transaction } from 'firebase-admin/firestore';
import type { TotalsDatabase, TotalsRecords } from './totals.ts';

export function databaseTotals(database: Firestore): TotalsDatabase {
  return { together: (work) => database.runTransaction((transaction) => work(records(database, transaction))) };
}

function records(database: Firestore, transaction: Transaction): TotalsRecords {
  const totals = database.collection('totals');

  return {
    async preparedFor(edition) {
      const lock = (await transaction.get(totals.doc(edition))).get('lock');
      return lock instanceof Timestamp ? lock.toDate() : null;
    },
    async categories(edition) {
      return (await transaction.get(database.doc(`nominees/${edition}`))).get('categories') ?? null;
    },
    async approved() {
      const cards = await transaction.get(database.collection('cards').select());
      return cards.docs.map(({ id }) => id);
    },
    async ballots(edition) {
      const ballots = await transaction.get(database.collection(`editions/${edition}/ballots`));
      return new Map(ballots.docs.map((ballot) => [ballot.id, { predictions: ballot.get('predictions') ?? {}, favorites: ballot.get('favorites') ?? {} }]));
    },
    save: (edition, counted, lock) => void transaction.set(totals.doc(edition), { ...counted, lock: Timestamp.fromDate(lock) }),
  };
}
