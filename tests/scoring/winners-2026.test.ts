import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readEditionFiles } from '../../load/edition-file.ts';
import { scoreBallot, type Announcement, type Ballot } from '../../scoring/scoring.ts';

describe('the 2026 Winners, for the rehearsal', () => {
  const { categories } = readEditionFiles().get('2026')!;
  const announcements: Announcement[] = JSON.parse(readFileSync('editions/2026.winners.json', 'utf8'));

  it('have each Category once, with Nominees of that Category', () => {
    expect(announcements.map(({ category }) => category).sort()).toEqual(categories.map(({ id }) => id).sort());
    for (const { category, winners } of announcements) {
      const nominees = categories.find(({ id }) => id === category)!.nominees.filter(({ withdrawn }) => !withdrawn);
      expect(winners.length, category).toBeGreaterThan(0);
      expect(nominees.map(({ id }) => id)).toEqual(expect.arrayContaining(winners));
    }
  });

  it('have one tied award, Live Action Short', () => {
    expect(announcements.filter(({ winners }) => winners.length > 1)).toEqual([
      { category: 'live-action-short', winners: ['live-action-short-the-singers', 'live-action-short-two-people-exchanging-saliva'] },
    ]);
  });

  it('give 24 points to a Ballot with every Winner, whichever of the two it has', () => {
    const allRight = (which: 0 | -1): Ballot => ({ predictions: Object.fromEntries(announcements.map(({ category, winners }) => [category, winners.at(which)])), favorites: {} });
    expect(scoreBallot({ categories, announcements }, allRight(0)).points).toBe(24);
    expect(scoreBallot({ categories, announcements }, allRight(-1)).points).toBe(24);
  });
});
