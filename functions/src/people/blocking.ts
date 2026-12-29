import type { Firestore } from '@google-cloud/firestore';
import { databaseGroups } from '../groups/database-groups.ts';
import { enterRemembered, leaveAll } from '../groups/groups.ts';

/** Called with `true` when the person is blocked, and with `false` when they are let in, or back in. */
type Change = (database: Firestore, id: string, blocked: boolean) => Promise<unknown>;

/**
 * What blocking someone does to each part of the database: a function, or the reason why there is
 * nothing to do. This is the only place that says it, so whoever adds a collection adds a line here,
 * and one in ../accounts/stored.ts. A test fails until they do.
 *
 * - Without the card, the access rules already refuse a Blocked User whatever comes from other people.
 *   A function is only needed for what others would still see of them.
 * - It has to work when it is repeated. With `false`, also when there is nothing to bring back.
 */
export const BLOCKING: Record<string, Change | `Nothing: ${string}` | `In people.ts: ${string}`> = {
  // First, and in one step with the Profile. It is what makes blocking work at once.
  cards: 'In people.ts: it is removed, and made again when the person is back',
  users: 'In people.ts: says that they are blocked and since when. A Scorekeeper stops being one, for good',

  // They need a new invite to come back. What waits for an approval is the invites they opened before it.
  groups: (database, id, blocked) => (blocked ? leaveAll : enterRemembered)(id, databaseGroups(database)),
  invites: 'Nothing: a Group that passes on gets a new one, with the Group',

  editions: 'Nothing: it is not about people',
  'editions/ballots': 'Nothing: without a card only they and the Admin see it, also after the Lock, and they can go on filling it in',
  'editions/progress': 'Nothing: only they and the Admin see it',
  'editions/watched': 'Nothing: only they see it',
  'editions/leaderboards': 'In people.ts: made again, once, after everyone who was blocked or let in',
  'editions/places': 'In people.ts: made again with the Leaderboards',
  'editions/counts': 'Nothing: it is not about people',
  nominees: 'Nothing: it is not about people',
  images: 'Nothing: it is not about people',
  totals: 'Nothing: they have no names, and stay as they were at the Lock',
};

export async function changeOthers(database: Firestore, id: string, blocked: boolean): Promise<void> {
  for (const change of Object.values(BLOCKING)) {
    if (typeof change === 'function') await change(database, id, blocked);
  }
}
