import { beforeEach, describe, expect, it } from 'vitest';
import { check, type Edition } from '../../functions/src/clock/clock.ts';
import { prepareTotals, type TotalsDatabase, type TotalsRecords } from '../../functions/src/clock/totals.ts';
import type { Ballot } from '../../src/app/ballot/ballot.ts';
import type { Category } from '../../src/app/nominees/nominee-list.ts';
import type { Totals } from '../../src/app/totals/totals.ts';

const LOCK = new Date('2027-03-14T22:55:00Z');
const BEFORE = new Date('2027-03-14T22:54:00Z');
const AFTER = new Date('2027-03-14T22:56:00Z');
const LATER = new Date('2027-03-14T23:01:00Z');
const EDITION: Edition = { id: '2027', lock: LOCK };

const category = (id: string, nominees: { id: string; withdrawn?: boolean }[]) =>
  ({ id, name: { 'pt-BR': id, 'en-US': id }, nominates: 'film', nominees: nominees.map((nominee) => ({ film: 'f1', credits: [], ...nominee })) }) as Category;

/** The database, in memory. */
class FakeDatabase implements TotalsDatabase, TotalsRecords {
  list: Category[] | null = [
    category('sound', [{ id: 'sound-f1' }, { id: 'sound-sinners' }, { id: 'sound-sirat', withdrawn: true }]),
    category('casting', [{ id: 'casting-hamnet' }]),
  ];
  cards = new Set<string>();
  saved = new Map<string, Ballot>();
  totals: { lock: Date; totals: Totals } | null = null;
  timesSaved = 0;

  together<T>(work: (records: TotalsRecords) => Promise<T>): Promise<T> {
    return work(this);
  }
  async preparedFor() {
    return this.totals?.lock ?? null;
  }
  async categories() {
    return this.list;
  }
  async approved() {
    return [...this.cards];
  }
  async ballots() {
    return this.saved;
  }
  save(_: string, totals: Totals, lock: Date) {
    this.timesSaved++;
    this.totals = { lock, totals };
  }

  play(id: string, predictions: Ballot['predictions'], favorites: Ballot['favorites'] = {}, isApproved = true) {
    this.saved.set(id, { predictions, favorites });
    if (isApproved) this.cards.add(id);
  }
}

let database: FakeDatabase;
beforeEach(() => {
  database = new FakeDatabase();
});

describe('how many people picked each Nominee', () => {
  it('counts Predictions and Favorites apart, without names', async () => {
    database.play('ana', { sound: 'sound-f1' }, { sound: 'sound-sinners', casting: 'casting-hamnet' });
    database.play('bia', { sound: 'sound-f1' }, { sound: 'sound-f1' });
    await prepareTotals(EDITION, AFTER, database);
    expect(database.totals!.totals).toEqual({
      people: 2,
      predictions: { sound: { 'sound-f1': 2 } },
      favorites: { sound: { 'sound-sinners': 1, 'sound-f1': 1 }, casting: { 'casting-hamnet': 1 } },
    });
  });

  // Pending and Blocked Users have a Ballot, and no card.
  it('only counts Approved Users', async () => {
    database.play('ana', { sound: 'sound-f1' });
    database.play('pending', { sound: 'sound-f1' }, {}, false);
    await prepareTotals(EDITION, AFTER, database);
    expect(database.totals!.totals).toEqual({ people: 1, predictions: { sound: { 'sound-f1': 1 } }, favorites: {} });
  });

  it('leaves out picks for nobody on the list, and people who picked nothing', async () => {
    database.play('ana', { sound: 'sound-sirat', casting: 'casting-made-up', editing: 'editing-f1' });
    database.play('bia', {});
    database.cards.add('never-opened-it');
    await prepareTotals(EDITION, AFTER, database);
    expect(database.totals!.totals).toEqual({ people: 0, predictions: {}, favorites: {} });
  });

  it('waits for the Lock, and for the last picks to arrive', async () => {
    database.play('ana', { sound: 'sound-f1' });
    await prepareTotals(EDITION, BEFORE, database);
    await prepareTotals(EDITION, LOCK, database);
    expect(database.totals).toBeNull();
    await prepareTotals(EDITION, AFTER, database);
    expect(database.totals).not.toBeNull();
  });

  it('is prepared once, also when someone is approved later', async () => {
    database.play('ana', { sound: 'sound-f1' });
    expect(await prepareTotals(EDITION, AFTER, database)).not.toBeNull();
    database.play('bia', { sound: 'sound-f1' });
    expect(await prepareTotals(EDITION, LATER, database)).toBeNull();
    expect(database.timesSaved).toBe(1);
    expect(database.totals!.totals.people).toBe(1);
  });

  // The owner can move the Ceremony of a rehearsal by hand, even after its Lock.
  it('is prepared again when the Ceremony got another time', async () => {
    database.play('ana', { sound: 'sound-f1' });
    await prepareTotals(EDITION, AFTER, database);
    const moved = { id: '2027', lock: new Date('2027-03-15T22:55:00Z') };
    database.play('bia', { sound: 'sound-f1' });
    expect(await prepareTotals(moved, LATER, database)).toBeNull();
    await prepareTotals(moved, new Date('2027-03-15T22:56:00Z'), database);
    expect(database.totals!.totals.people).toBe(2);
  });

  it('waits for the Nominee list', async () => {
    database.list = null;
    expect(await prepareTotals(EDITION, AFTER, database)).toBeNull();
    expect(database.totals).toBeNull();
  });
});

describe('the check every five minutes', () => {
  const OTHER: Edition = { id: '2026', lock: BEFORE };

  it('gives every task every Edition and the time, and says what was done', async () => {
    const asked: string[] = [];
    const task =
      (name: string) =>
      async ({ id }: Edition, now: Date) => {
        asked.push(`${name} ${id} ${now.toISOString()}`);
        return id === '2026' ? 'done' : null;
      };
    expect(await check([EDITION, OTHER], { one: task('one'), two: task('two') }, AFTER)).toEqual(['one, 2026: done', 'two, 2026: done']);
    expect(asked.length).toBe(4);
    expect(asked).toContain('two 2027 2027-03-14T22:56:00.000Z');
  });

  it('goes on when something fails, and then says that it failed', async () => {
    const done: string[] = [];
    const tasks = {
      broken: async ({ id }: Edition) => {
        if (id === '2027') throw new Error('Google refused');
        done.push('broken 2026');
        return null;
      },
      works: async ({ id }: Edition) => {
        done.push(`works ${id}`);
        return null;
      },
    };
    await expect(check([EDITION, OTHER], tasks, AFTER)).rejects.toThrow('broken, 2027: Error: Google refused');
    expect(done.sort()).toEqual(['broken 2026', 'works 2026', 'works 2027']);
  });
});
