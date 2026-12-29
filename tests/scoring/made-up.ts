import type { Announcement, Approval, Ballot, EditionResults, Group, Person, Picks } from '../../scoring/scoring.ts';

export interface MadeUpNight {
  edition: EditionResults;
  people: Person[];
  groups: Group[];
}

type Categories = EditionResults['categories'];

/** The same seed always makes the same night, so a failure can be seen again. */
export function randomFrom(seed: number) {
  // mulberry32
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const upTo = (most: number) => Math.floor(next() * (most + 1));
  return {
    chance: (odds: number) => next() < odds,
    upTo,
    pick: <T>(list: readonly T[]): T => list[upTo(list.length - 1)]!,
  };
}
type Random = ReturnType<typeof randomFrom>;

/** A few Categories with a few Nominees, so that people are level often. */
export function makeCategories({ upTo }: Random): Categories {
  return Array.from({ length: 1 + upTo(5) }, (_, category) => ({
    id: `category-${category}`,
    nominees: Array.from({ length: 2 + upTo(3) }, (_, nominee) => ({ id: `nominee-${category}-${nominee}` })),
  }));
}

export function makeNight(random: Random, categories: Categories, { people: howMany, sent }: { people: number; sent: number }): MadeUpNight {
  const { chance, upTo, pick } = random;
  const withdrawn = categories.map(({ id, nominees }) => ({ id, nominees: nominees.map((nominee) => (chance(0.04) ? { ...nominee, withdrawn: true } : nominee)) }));
  const people = Array.from({ length: howMany }, (_, index): Person => {
    const approval: Approval = chance(0.8) ? 'approved' : pick(['pending', 'blocked']);
    // The ids are not in the order of the list.
    const id = `person-${(index * 7919) % 10007}`;
    return chance(0.08) ? { id, approval } : { id, approval, ballot: makeBallot(random, categories) };
  });
  const groups = Array.from({ length: upTo(4) }, (_, index) => ({
    id: `group-${index}`,
    // Someone who erased their account, and sometimes the same person twice.
    members: ['nobody', ...Array.from({ length: upTo(20) }, () => (howMany ? pick(people).id : 'nobody'))],
  }));
  return { edition: { categories: withdrawn, announcements: makeAnnouncements(random, categories, sent) }, people, groups };
}

function makeBallot({ chance, pick }: Random, categories: Categories): Ballot {
  const blank = pick([0, 0.1, 0.5, 1]);
  const copies = pick([0, 0.3, 1]);
  const makePicks = (copied?: Picks): Picks =>
    Object.fromEntries(
      categories.map(({ id, nominees }) => {
        if (copied && chance(copies)) return [id, copied[id]];
        if (chance(blank)) return [id, pick([null, undefined, '', 'a-nominee-that-is-gone'])];
        return [id, pick(nominees).id];
      }),
    );
  const predictions = makePicks();
  return { predictions, favorites: makePicks(predictions) };
}

/** Mostly new Winners, with every way to change one that was already sent. */
function makeAnnouncements({ chance, pick }: Random, categories: Categories, howMany: number): Announcement[] {
  const winners = new Map<string, string[]>();
  return Array.from({ length: howMany }, () => {
    const waiting = categories.filter(({ id }) => !winners.get(id)?.length);
    const { id: category, nominees } = pick(waiting.length && chance(0.7) ? waiting : categories);
    const now = winners.get(category) ?? [];
    const any = () => pick(nominees).id;
    const sent = !now.length
      ? chance(0.15)
        ? [any(), any()]
        : [any()]
      : pick([
          () => [any()], // corrected, or the same again
          () => [...now, any()], // the second Winner of a tied award
          () => [any(), any()],
          () => now.slice(1), // one of them taken back
          () => [...now].reverse(),
          () => [],
        ])();
    winners.set(category, sent);
    return { category, winners: sent };
  });
}
