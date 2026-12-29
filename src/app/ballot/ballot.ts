import type { Ballot } from '../../../scoring/scoring';
import type { Category, Nominee } from '../nominees/nominee-list';

export type { Ballot };
export type Pick = 'prediction' | 'favorite';

/** One pick in one Category. Null takes the pick back. */
export interface Change {
  category: string;
  pick: Pick;
  nominee: string | null;
}

/** Where each pick is saved in a Ballot. */
export const LISTS = { prediction: 'predictions', favorite: 'favorites' } as const satisfies Record<Pick, keyof Ballot>;

export const emptyBallot = (): Ballot => ({ predictions: {}, favorites: {} });

export function withChange(ballot: Ballot, { category, pick, nominee }: Change): Ballot {
  const list = LISTS[pick];
  const { [category]: _, ...others } = ballot[list];
  return { ...ballot, [list]: nominee === null ? others : { ...others, [category]: nominee } };
}

/** The Nominee a person picked, or null. A pick for a Nominee that left the list counts as none. */
export function pickIn(ballot: Ballot, category: Category, pick: Pick): Nominee | null {
  const id = ballot[LISTS[pick]][category.id];
  return category.nominees.find((nominee) => nominee.id === id && !nominee.withdrawn) ?? null;
}

/** The Categories where the Prediction or the Favorite is missing. */
export function unfinished(ballot: Ballot, categories: Category[]): Category[] {
  return categories.filter((category) => !pickIn(ballot, category, 'prediction') || !pickIn(ballot, category, 'favorite'));
}

/** How many Categories have both picks. The database keeps it apart from the picks, for whoever may see only this. */
export function filledIn(ballot: Ballot, categories: Category[]): number {
  return categories.length - unfinished(ballot, categories).length;
}

/** The Categories with both picks, where the person cheers for someone they do not expect to win. */
export function different(ballot: Ballot, categories: Category[]): Category[] {
  return categories.filter((category) => {
    const favorite = pickIn(ballot, category, 'favorite');
    const prediction = pickIn(ballot, category, 'prediction');
    return favorite && prediction && favorite.id !== prediction.id;
  });
}

/** The Categories where two people picked the same Nominee. A pick that is missing is not the same as another one. */
export function same(one: Ballot, other: Ballot, categories: Category[], pick: Pick): Category[] {
  return categories.filter((category) => {
    const nominee = pickIn(one, category, pick);
    return nominee && nominee.id === pickIn(other, category, pick)?.id;
  });
}

/** Where to go from a Category: the next unfinished one, going around the end of the list, or null when there is no other. */
export function nextUnfinished(ballot: Ballot, categories: Category[], from: string): Category | null {
  const start = categories.findIndex(({ id }) => id === from) + 1;
  return unfinished(ballot, [...categories.slice(start), ...categories.slice(0, start)]).find(({ id }) => id !== from) ?? null;
}
