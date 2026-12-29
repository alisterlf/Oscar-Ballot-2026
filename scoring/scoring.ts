// The rules that turn Ballots and Winners into points and places. The app and the server both use this file,
// so it reads nothing, saves nothing and imports nothing. The decisions behind the rules are in issues 10 and 19.

const TOP = 100;

/** Nominee ids by Category id. */
export type Picks = Record<string, string | null | undefined>;

export interface Ballot {
  predictions: Picks;
  favorites: Picks;
}

/** All the Winners of one Category from this moment on. None means the Winner was taken back. */
export interface Announcement {
  category: string;
  winners: string[];
}

export interface EditionResults {
  /** As in the Nominee list. */
  categories: { id: string; nominees: { id: string; withdrawn?: boolean }[] }[];
  /** Everything that was sent on the night, oldest first. Correct a Winner by adding another one, never by changing the old one. */
  announcements: Announcement[];
}

/** How one Ballot did. The lists have Category ids. */
export interface Score {
  points: number;
  /** Where the Prediction was right. */
  correct: string[];
  /** Where the Favorite won, whether or not the Prediction was right. */
  favoritesWon: string[];
  /** Of those, the ones that decide ties: the Prediction missed, or is blank. */
  tiebreakers: string[];
}

export type Approval = 'pending' | 'approved' | 'blocked';

/** Someone who signed in. Only Approved Users appear on a Leaderboard. */
export interface Person {
  id: string;
  approval: Approval;
  ballot?: Ballot;
}

export interface Group {
  id: string;
  members: string[];
}

/** One person on a Leaderboard. */
export interface Row {
  person: string;
  place: number;
  /** The place before the latest change. Null if there was no Winner yet, so there were no places. */
  placeBefore: number | null;
  points: number;
  /** How many Favorites decide ties for this person. */
  tiebreak: number;
  /** Whether they predicted a Winner of the Category that changed last. */
  gotLatest: boolean;
}

export interface GroupRow extends Row {
  /** Those Favorites, as Nominee ids, in the order of the Categories. */
  tiebreakNominees: string[];
}

export interface GroupLeaderboard {
  rows: GroupRow[];
  /** The members without a place, to show after the others. */
  noPredictions: string[];
}

/** The last time the Winners of a Category really changed. */
export interface LatestChange {
  category: string;
  /** The Winners it has now. Empty if they were taken back. */
  winners: string[];
  /** The ones it had right before and lost, in a correction. */
  replaced: string[];
}

export interface Leaderboards {
  /** Null before the first Winner. */
  latest: LatestChange | null;
  /** How many people are playing, and the first 100 rows, even if that cuts a shared place. */
  global: { players: number; top: Row[] };
  /** The global row of everyone who is playing, by person id. */
  own: Map<string, Row>;
  /** By Group id. */
  groups: Map<string, GroupLeaderboard>;
}

/**
 * How one Ballot did, for the person's own screens and the Results Card. It works for Pending Users too.
 * Stops with an error if a Winner is not a Nominee of its Category.
 */
export function scoreBallot(edition: EditionResults, ballot: Ballot): Score {
  return score(edition, replay(edition).winners, ballot);
}

/**
 * Every Leaderboard, worked out again from the start, so a correction leaves nothing behind.
 * Stops with an error if a Winner is not a Nominee of its Category.
 *
 * `people` is everyone who may count in this Edition. Leave out whoever was approved or unblocked after it was finished,
 * which this cannot tell. Whoever is in a Group and not in `people` is left out too.
 */
export function buildLeaderboards(edition: EditionResults, people: Person[], groups: Group[]): Leaderboards {
  const { winners, before, latest } = replay(edition);
  const players = new Map<string, Player>();
  const noPredictions = new Set<string>();
  for (const { id, approval, ballot } of people) {
    if (approval !== 'approved') continue;
    if (ballot && hasPredictions(edition, ballot)) {
      players.set(id, { person: id, ballot, now: score(edition, winners, ballot), before: before && score(edition, before, ballot) });
    } else noPredictions.add(id);
  }

  const toRow = ({ player: { person, now }, place, placeBefore }: Placed): Row => ({
    person,
    place,
    placeBefore,
    points: now.points,
    tiebreak: now.tiebreakers.length,
    gotLatest: !!latest && now.correct.includes(latest.category),
  });
  const toGroupRow = (placed: Placed): GroupRow => {
    const { now, ballot } = placed.player;
    return { ...toRow(placed), tiebreakNominees: now.tiebreakers.map((category) => ballot.favorites[category]!) };
  };

  const everyone = rank([...players.values()]).map(toRow);
  return {
    latest,
    global: { players: everyone.length, top: everyone.slice(0, TOP) },
    own: new Map(everyone.map((row) => [row.person, row])),
    groups: new Map(
      groups.map(({ id, members }) => {
        const inGroup = [...new Set(members)];
        return [
          id,
          {
            rows: rank(inGroup.flatMap((member) => players.get(member) ?? [])).map(toGroupRow),
            noPredictions: inGroup.filter((member) => noPredictions.has(member)).sort(),
          },
        ];
      }),
    ),
  };
}

interface Player {
  person: string;
  ballot: Ballot;
  now: Score;
  before: Score | null;
}

interface Placed {
  player: Player;
  place: number;
  placeBefore: number | null;
}

function hasPredictions({ categories }: EditionResults, { predictions }: Ballot): boolean {
  return categories.some(({ id, nominees }) => nominees.some((nominee) => nominee.id === predictions[id]));
}

function rank(players: Player[]): Placed[] {
  const before = placesBy(players, (player) => player.before);
  return [...placesBy(players, (player) => player.now)].map(([player, place]) => ({ player, place, placeBefore: before.get(player) ?? null }));
}

/** In order. People level on points and on the tiebreak share the place, and the next one is skipped. */
function placesBy(players: Player[], scoreOf: (player: Player) => Score | null): Map<Player, number> {
  const scored = players.flatMap((player) => {
    const its = scoreOf(player);
    return its ? { player, points: its.points, tiebreak: its.tiebreakers.length } : [];
  });
  scored.sort((a, b) => b.points - a.points || b.tiebreak - a.tiebreak || (a.player.person < b.player.person ? -1 : 1));
  const places = new Map<Player, number>();
  let place = 1;
  for (const [index, { player, points, tiebreak }] of scored.entries()) {
    const ahead = scored[index - 1];
    if (ahead?.points !== points || ahead.tiebreak !== tiebreak) place = index + 1;
    places.set(player, place);
  }
  return places;
}

/** Nominee ids by Category id. A Category without a Winner has none, or is not there. */
type Winners = Map<string, string[]>;

function score({ categories }: EditionResults, winners: Winners, { predictions, favorites }: Ballot): Score {
  const won = (picks: Picks) => categories.map(({ id }) => id).filter((id) => winners.get(id)?.includes(picks[id] ?? ''));
  const correct = won(predictions);
  const favoritesWon = won(favorites);
  return { points: correct.length, correct, favoritesWon, tiebreakers: favoritesWon.filter((id) => !correct.includes(id)) };
}

interface Night {
  winners: Winners;
  latest: LatestChange | null;
  /** The Winners that the latest change is compared with. Null if there were none. */
  before: Winners | null;
}

/** Goes through everything that was sent, from the start. */
function replay({ categories, announcements }: EditionResults): Night {
  const nominees = new Map(categories.map(({ id, nominees }) => [id, new Map(nominees.map((nominee) => [nominee.id, nominee]))]));
  let winners: Winners = new Map();
  let before: Winners = winners;
  let latest: LatestChange | null = null;
  for (const { category, winners: sent } of announcements) {
    const inCategory = nominees.get(category);
    if (!inCategory) throw new Error(`"${category}" is not a Category of this Edition`);
    for (const id of sent) if (!inCategory.has(id)) throw new Error(`"${id}" is not a Nominee of "${category}"`);
    const now = [...new Set(sent)].filter((id) => !inCategory.get(id)!.withdrawn);
    const was = winners.get(category) ?? [];
    const replaced = was.filter((id) => !now.includes(id));
    if (!replaced.length && was.length === now.length) continue;
    // The second Winner of a tied award belongs with the first. Otherwise it looks like a drop for whoever got the first.
    before = replaced.length ? winners : new Map([...winners].filter(([id]) => id !== category));
    winners = new Map([...winners, [category, now]]);
    latest = { category, winners: now, replaced };
  }
  return { winners, latest, before: [...before.values()].some((ids) => ids.length) ? before : null };
}
