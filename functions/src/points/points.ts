import { type Announcement, type Ballot, buildLeaderboards, type EditionResults, type Group, type GroupRow, type LatestChange, type Row } from '../../../scoring/scoring.ts';
import { lockOf } from '../../../src/app/ballot/lock.ts';
import type { Edition } from '../clock/clock.ts';
import { TIME_TO_ARRIVE } from '../clock/totals.ts';
import type { Card } from '../people/people.ts';

export type Role = 'admin' | 'scorekeeper' | null;

/** One entry in the history of an Edition: all the Winners of its Category from then on. */
export interface Sent extends Announcement {
  at: Date;
}

/** Everything that the points of one Edition come from. */
export interface Night extends EditionResults {
  announcements: Sent[];
  /** Of every Approved User, by person id. */
  cards: Map<string, Card>;
  /** By person id. Also has the ones of people who are not approved. */
  ballots: Map<string, Ballot>;
  groups: Group[];
}

type Latest = LatestChange & { at: Date };
/** With the name and the photo, so that no phone has to look up everyone on a Leaderboard. */
type Named<T> = T & Card;

/** What the phones read. Each part is one document. */
export interface Saved {
  /** `rows` has the first 100. Without a Winner there are no places, so it is empty. */
  everyone: { players: number; latest: Latest | null; rows: Named<Row>[] };
  /** By Group id. None without a Winner. */
  groups: Map<string, { latest: Latest | null; rows: Named<GroupRow>[]; noPredictions: Named<{ person: string }>[] }>;
  /** Everyone's own place among all, by person id. None without a Winner. */
  places: Map<string, Row>;
}

export interface Records {
  role(id: string): Promise<Role>;
  /** Null when there is no such Edition. */
  edition(edition: string): Promise<{ ceremonyAt: Date | null; announcements: Sent[] } | null>;
  categories(edition: string): Promise<EditionResults['categories']>;
  /** From now on, no count that started before this one can save anything. Resolves to the number of this one. */
  startCount(edition: string): Promise<number>;
  saveAnnouncements(edition: string, announcements: Sent[]): void;
}

export interface Points {
  /** Everything read and saved in it is one step: it all happens, or nothing does. */
  together<T>(work: (records: Records) => Promise<T>): Promise<T>;
  /** The Editions that already have Leaderboards. */
  counted(): Promise<string[]>;
  isCounted(edition: string): Promise<boolean>;
  read(edition: string): Promise<Night>;
  /** Replaces everything from the count before. Saves nothing if another count started after this one. */
  save(edition: string, count: number, saved: Saved): Promise<void>;
}

/** An answer, not a failure: trying again changes nothing. */
export class Refused extends Error {
  readonly reason: 'not-allowed' | 'before-lock' | 'invalid';
  constructor(reason: Refused['reason']) {
    super(reason);
    this.reason = reason;
  }
}

/**
 * Saves all the Winners that a Category has from now on, and counts every point again. No Winners takes them back.
 * If it fails halfway, calling it again finishes the work.
 */
export async function enterWinners(
  { edition, category, winners }: { edition: unknown; category: unknown; winners: unknown },
  by: string,
  points: Points,
  now: Date,
): Promise<void> {
  if (!isId(edition) || !isId(category) || !Array.isArray(winners) || !winners.every(isId)) throw new Refused('invalid');
  const count = await points.together(async (records) => {
    if (!(await records.role(by))) throw new Refused('not-allowed');
    const found = await records.edition(edition);
    if (!found) throw new Refused('invalid');
    if (!found.ceremonyAt || now < lockOf(found.ceremonyAt)) throw new Refused('before-lock');
    const nominees = (await records.categories(edition)).find(({ id }) => id === category)?.nominees.filter(({ withdrawn }) => !withdrawn);
    if (!nominees || new Set(winners).size < winners.length || !winners.every((winner) => nominees.some(({ id }) => id === winner))) throw new Refused('invalid');

    const started = await records.startCount(edition);
    const before = winnersOf(category, found.announcements);
    const isNew = before.length !== winners.length || before.some((winner) => !winners.includes(winner));
    if (isNew) records.saveAnnouncements(edition, [...found.announcements, { category, winners, at: now }]);
    return started;
  });
  await finishCount(edition, count, points);
}

/** The Winners that a Category has now. */
const winnersOf = (category: string, announcements: Sent[]) => announcements.findLast((sent) => sent.category === category)?.winners ?? [];

const isId = (value: unknown): value is string => typeof value === 'string' && /^[\w-]{1,100}$/.test(value);

/** Makes the Leaderboards of one Edition again, or its first ones. */
export async function countAgain(edition: string, points: Points): Promise<Saved> {
  return finishCount(edition, await points.together((records) => records.startCount(edition)), points);
}

/** For the check every five minutes: until the first Winner, the global Leaderboard only says how many people are playing. */
export async function prepareLeaderboards({ id, lock }: Edition, now: Date, points: Points): Promise<string | null> {
  if (+now < +lock + TIME_TO_ARRIVE || (await points.isCounted(id))) return null;
  return `made the first Leaderboards, for ${(await countAgain(id, points)).everyone.players} people`;
}

/** For after someone was let in, blocked or erased, or a Group changed. It does nothing before an Edition has Leaderboards. */
export async function countEverythingAgain(points: Points): Promise<void> {
  for (const edition of await points.counted()) await countAgain(edition, points);
}

/** The order matters: whatever was saved before the count started is in it, and an older count cannot replace it any more. */
async function finishCount(edition: string, count: number, points: Points): Promise<Saved> {
  const saved = prepare(await points.read(edition));
  await points.save(edition, count, saved);
  return saved;
}

function prepare(night: Night): Saved {
  const { categories, announcements, cards, ballots, groups } = night;
  const people = [...cards.keys()].map((id) => ({ id, approval: 'approved' as const, ballot: ballots.get(id) }));
  const boards = buildLeaderboards(night, people, groups);
  const named = <T extends { person: string }>(row: T): Named<T> => ({ ...row, ...cards.get(row.person)! });
  const latest = boards.latest && { ...boards.latest, at: announcements.findLast(({ category }) => category === boards.latest!.category)!.at };
  // Taking back the only Winner is the same as before the first one: everyone would share the first place.
  if (!categories.some(({ id }) => winnersOf(id, announcements).length))
    return { everyone: { players: boards.global.players, latest, rows: [] }, groups: new Map(), places: new Map() };
  return {
    everyone: { players: boards.global.players, latest, rows: boards.global.top.map(named) },
    groups: new Map(
      [...boards.groups].map(([id, { rows, noPredictions }]) => [id, { latest, rows: rows.map(named), noPredictions: noPredictions.map((person) => named({ person })) }]),
    ),
    places: boards.own,
  };
}
