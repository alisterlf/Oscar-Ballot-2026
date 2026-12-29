import { describe, expect, it } from 'vitest';
import { readEditionFiles } from '../../load/edition-file.ts';
import { buildLeaderboards, type Leaderboards } from '../../scoring/scoring.ts';
import { makeCategories, makeNight, randomFrom, type MadeUpNight } from './made-up.ts';
import { countAgain, type SecondCount } from './second-count.ts';

const { categories } = readEditionFiles().get('2026')!;

function count({ edition, people, groups }: MadeUpNight): Leaderboards {
  return buildLeaderboards(edition, people, groups);
}

/** The Leaderboards, laid out like the second count. */
function laidOut({ latest, global, own, groups }: Leaderboards): SecondCount {
  return { latest, ...global, own: Object.fromEntries(own), groups: Object.fromEntries(groups) };
}

function second({ edition, people, groups }: MadeUpNight): SecondCount {
  return countAgain({ ...edition, people, groups });
}

/** The two may name the Winners that left a tied award in another order, which means nothing. */
function sorted(count: SecondCount): SecondCount {
  return { ...count, latest: count.latest && { ...count.latest, replaced: [...count.latest.replaced].sort() } };
}

describe('the rules and the second count agree', () => {
  it('on 3,000 small nights, where many people are level', () => {
    const seen = { sharedPlace: 0, tiebreak: 0, tiedAward: 0, correction: 0, takenBack: 0, moved: 0, noPredictions: 0 };
    for (let seed = 1; seed <= 3000; seed++) {
      const random = randomFrom(seed);
      const night = makeNight(random, makeCategories(random), { people: random.upTo(30), sent: random.upTo(12) });
      const first = laidOut(count(night));
      expect(sorted(first), `seed ${seed}`).toEqual(sorted(second(night)));

      const { top, latest, groups } = first;
      if (top.some(({ place }, index) => place === top[index - 1]?.place)) seen.sharedPlace++;
      if (top.some((row, index) => row.points === top[index - 1]?.points && row.place !== top[index - 1]?.place)) seen.tiebreak++;
      if (latest && latest.winners.length > 1) seen.tiedAward++;
      if (latest?.winners.length && latest.replaced.length) seen.correction++;
      if (latest && !latest.winners.length) seen.takenBack++;
      if (top.some(({ place, placeBefore }) => placeBefore && placeBefore !== place)) seen.moved++;
      if (Object.values(groups).some(({ noPredictions }) => noPredictions.length)) seen.noPredictions++;
    }
    // Agreeing means little if the nights never got to the hard cases.
    for (const [what, nights] of Object.entries(seen)) expect(nights, what).toBeGreaterThan(200);
  });

  it('on 60 whole nights of 2026, with more people than the Leaderboard shows', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const night = makeNight(randomFrom(seed), categories, { people: 250, sent: 40 });
      expect(sorted(laidOut(count(night))), `seed ${seed}`).toEqual(sorted(second(night)));
    }
  });
});
