import type { Ballot } from '../../../src/app/ballot/ballot.ts';
import type { Category } from '../../../src/app/nominees/nominee-list.ts';
import { countPicks, type Totals } from '../../../src/app/totals/totals.ts';
import type { Edition } from './clock.ts';

/** A pick made in the last second, or a clock that is a little ahead of the database's, is not left out. */
export const TIME_TO_ARRIVE = 30_000;

export interface TotalsRecords {
  /** The Lock that the saved totals are from, or null when there are none. */
  preparedFor(edition: string): Promise<Date | null>;
  /** Null before the Nominee list is loaded. */
  categories(edition: string): Promise<Category[] | null>;
  /** The ids of the Approved Users. */
  approved(): Promise<string[]>;
  /** By the id of their owner. */
  ballots(edition: string): Promise<Map<string, Ballot>>;
  save(edition: string, totals: Totals, lock: Date): void;
}

export interface TotalsDatabase {
  /** Everything read and saved in it is one step: it all happens, or nothing does. */
  together<T>(work: (records: TotalsRecords) => Promise<T>): Promise<T>;
}

/** Counts, once, how many Approved Users picked each Nominee. Nobody can change a Ballot any more. */
export async function prepareTotals({ id, lock }: Edition, now: Date, database: TotalsDatabase): Promise<string | null> {
  if (+now < +lock + TIME_TO_ARRIVE) return null;
  return database.together(async (records) => {
    // The Lock only changes afterwards if the owner moves the Ceremony by hand, as in a rehearsal.
    if (+((await records.preparedFor(id)) ?? 0) === +lock) return null;
    const categories = await records.categories(id);
    if (!categories) return null;
    const approved = new Set(await records.approved());
    const ballots = [...(await records.ballots(id))].flatMap(([person, ballot]) => (approved.has(person) ? [ballot] : []));
    const totals = countPicks(ballots, categories);
    records.save(id, totals, lock);
    return `counted the picks of ${totals.people} people`;
  });
}
