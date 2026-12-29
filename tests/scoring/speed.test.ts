import { expect, it } from 'vitest';
import { readEditionFiles } from '../../load/edition-file.ts';
import { buildLeaderboards, type Person } from '../../scoring/scoring.ts';
import { makeNight, randomFrom } from './made-up.ts';

it('makes every Leaderboard for 3,000 full Ballots well within the few seconds people wait for a Winner', () => {
  const { categories } = readEditionFiles().get('2026')!;
  const random = randomFrom(2026);
  const { edition } = makeNight(random, categories, { people: 0, sent: 60 });
  const fullPicks = () => Object.fromEntries(categories.map(({ id, nominees }) => [id, random.pick(nominees).id]));
  const people = Array.from({ length: 3000 }, (_, index): Person => ({
    id: `person-${index}`,
    approval: 'approved',
    ballot: { predictions: fullPicks(), favorites: fullPicks() },
  }));
  const ids = people.map(({ id }) => id);
  // One Group for every 5 people, and 20 with the most a Group can have.
  const small = Array.from({ length: 600 }, (_, index) => ({ id: `small-${index}`, members: ids.slice(index * 5, index * 5 + 5) }));
  const full = Array.from({ length: 20 }, (_, index) => ({ id: `full-${index}`, members: ids.slice(index * 140, index * 140 + 200) }));

  const start = performance.now();
  const { global, groups } = buildLeaderboards(edition, people, [...small, ...full]);
  const took = performance.now() - start;

  expect(global.players).toBe(3000);
  expect(groups.get('full-0')!.rows).toHaveLength(200);
  // It takes a small part of this. The rest is for a slow computer.
  expect(took).toBeLessThan(1000);
});
