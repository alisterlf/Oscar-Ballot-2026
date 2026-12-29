// Only types, and from this package, so that the tests that reach this file also run without the ones of this folder.
import type { DocumentData, DocumentReference, Firestore, Timestamp, Transaction } from '@google-cloud/firestore';
import type { Card } from '../people/people.ts';
import type { Night, Points, Records, Role, Sent } from './points.ts';

/** The global Leaderboard is beside the ones of the Groups. No Group can have this id. */
const EVERYONE = 'everyone';
/** Google takes up to 10 MB in one step, and a Leaderboard of 200 people has about 50 KB. */
const MOST_TOGETHER = { places: 500, leaderboards: 100 };

type Change = [document: DocumentReference, content: DocumentData | null];

export function databasePoints(database: Firestore): Points {
  const parts = (edition: string) => {
    const document = database.doc(`editions/${edition}`);
    return { document, leaderboards: document.collection('leaderboards'), places: document.collection('places'), latest: document.collection('counts').doc('latest') };
  };

  return {
    together: (work) => database.runTransaction((transaction) => work(records(database, transaction))),

    async counted() {
      const editions = await database.collection('editions').listDocuments();
      if (!editions.length) return [];
      const saved = await database.getAll(...editions.map(({ id }) => parts(id).leaderboards.doc(EVERYONE)), { fieldMask: ['players'] });
      return editions.filter((_, index) => saved[index]!.exists).map(({ id }) => id);
    },

    async isCounted(edition) {
      return (await parts(edition).leaderboards.doc(EVERYONE).get()).exists;
    },

    async read(edition): Promise<Night> {
      const { document } = parts(edition);
      const [found, nominees, cards, ballots, groups] = await Promise.all([
        document.get(),
        database.doc(`nominees/${edition}`).get(),
        database.collection('cards').get(),
        document.collection('ballots').select('predictions', 'favorites').get(),
        database.collection('groups').select('members').get(),
      ]);
      return {
        categories: nominees.get('categories') ?? [],
        announcements: toAnnouncements(found.get('announcements')),
        cards: new Map(cards.docs.map((card) => [card.id, { displayName: card.get('displayName'), photoUrl: card.get('photoUrl') ?? null } satisfies Card])),
        ballots: new Map(ballots.docs.map((ballot) => [ballot.id, { predictions: ballot.get('predictions') ?? {}, favorites: ballot.get('favorites') ?? {} }])),
        groups: groups.docs.map((group) => ({ id: group.id, members: group.get('members') ?? [] })),
      };
    },

    async save(edition, count, saved) {
      const { leaderboards, places, latest } = parts(edition);
      const newLeaderboards = new Map<string, DocumentData>([...saved.groups, [EVERYONE, saved.everyone]]);

      /** Checks the count in the same step. A newer one waits for this step, and then replaces what it saved. */
      const save = (changes: Change[]) =>
        database.runTransaction(async (transaction) => {
          if ((await transaction.get(latest)).get('started') !== count) return;
          for (const [document, content] of changes) {
            if (content) transaction.set(document, content);
            else transaction.delete(document);
          }
        });
      const replace = async (collection: typeof places, contents: Map<string, DocumentData>, most: number) => {
        const before = await collection.select().get();
        const gone = before.docs.filter(({ id }) => !contents.has(id)).map(({ ref }): Change => [ref, null]);
        const changes = [...[...contents].map(([id, content]): Change => [collection.doc(id), { ...content }]), ...gone];
        await Promise.all(inPieces(changes, most).map(save));
      };
      await Promise.all([replace(leaderboards, newLeaderboards, MOST_TOGETHER.leaderboards), replace(places, saved.places as Map<string, DocumentData>, MOST_TOGETHER.places)]);
    },
  };

  function records(database: Firestore, transaction: Transaction): Records {
    return {
      async role(id) {
        return ((await transaction.get(database.doc(`users/${id}`))).get('role') as Role | undefined) ?? null;
      },
      async edition(edition) {
        const found = await transaction.get(parts(edition).document);
        if (!found.exists) return null;
        const ceremonyAt = found.get('ceremonyAt') as Timestamp | undefined;
        return { ceremonyAt: ceremonyAt?.toDate() ?? null, announcements: toAnnouncements(found.get('announcements')) };
      },
      async categories(edition) {
        return (await transaction.get(database.doc(`nominees/${edition}`))).get('categories') ?? [];
      },
      async startCount(edition) {
        const { latest } = parts(edition);
        const started = ((await transaction.get(latest)).get('started') ?? 0) + 1;
        transaction.set(latest, { started });
        return started;
      },
      saveAnnouncements: (edition, announcements) => void transaction.update(parts(edition).document, { announcements }),
    };
  }
}

function toAnnouncements(saved: { category: string; winners: string[]; at: Timestamp }[] | undefined): Sent[] {
  return (saved ?? []).map(({ category, winners, at }) => ({ category, winners, at: at.toDate() }));
}

function inPieces<T>(all: T[], most: number): T[][] {
  return Array.from({ length: Math.ceil(all.length / most) }, (_, index) => all.slice(index * most, (index + 1) * most));
}
