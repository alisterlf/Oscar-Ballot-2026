import { type Ballot, LISTS, type Pick, pickIn } from '../ballot/ballot';
import type { Category } from '../nominees/nominee-list';

/** Nominee ids by Category id, each with how many people picked it. Whoever nobody picked is not there. */
export type Counted = Record<string, Record<string, number>>;

/** How many Approved Users picked each Nominee. It has no names. */
export interface Totals {
  /** How many of them picked something. */
  people: number;
  predictions: Counted;
  favorites: Counted;
}

export function countPicks(ballots: Ballot[], categories: Category[]): Totals {
  const totals: Totals = { people: 0, predictions: {}, favorites: {} };
  for (const ballot of ballots) {
    let hasPicks = false;
    for (const category of categories) {
      for (const pick of ['prediction', 'favorite'] satisfies Pick[]) {
        const nominee = pickIn(ballot, category, pick);
        if (!nominee) continue;
        hasPicks = true;
        const counted = (totals[LISTS[pick]][category.id] ??= {});
        counted[nominee.id] = (counted[nominee.id] ?? 0) + 1;
      }
    }
    if (hasPicks) totals.people++;
  }
  return totals;
}
