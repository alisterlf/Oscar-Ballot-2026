// A second way of counting points, written from the rules alone, without looking at scoring/, and compared
// with it. Keep it that way: a copied line would bring the same mistake along. It favors the plainest
// reading of each rule over speed.

export interface Nominee {
  id: string;
  withdrawn?: boolean;
}

export interface Category {
  id: string;
  nominees: Nominee[];
}

/** The complete list of Winners of one Category, from that moment on. */
export interface Announcement {
  category: string;
  winners: string[];
}

/** Nominee ids by Category id. */
export type Picks = Record<string, string | null | undefined>;

export interface Person {
  id: string;
  approval: 'pending' | 'approved' | 'blocked';
  ballot?: { predictions: Picks; favorites: Picks };
}

export interface Group {
  id: string;
  members: string[];
}

export interface Line {
  person: string;
  points: number;
  place: number;
  placeBefore: number | null;
  gotLatest: boolean;
  tiebreak: number;
}

export interface GroupLine extends Line {
  tiebreakNominees: string[];
}

export interface SecondCount {
  latest: { category: string; winners: string[]; replaced: string[] } | null;
  players: number;
  top: Line[];
  own: Record<string, Line>;
  groups: Record<string, { rows: GroupLine[]; noPredictions: string[] }>;
}

/** Winners by Category id. A Category without a Winner has an empty list. */
type Winners = Map<string, string[]>;

interface Night {
  now: Winners;
  before: Winners;
  latest: SecondCount['latest'];
}

interface Score {
  points: number;
  tiebreakNominees: string[];
}

export function countAgain(input: { categories: Category[]; announcements: Announcement[]; people: Person[]; groups: Group[] }): SecondCount {
  const { categories, announcements, people, groups } = input;
  const night = replay(categories, announcements);

  const approved = people.filter((person) => person.approval === 'approved');
  const players = approved.filter((person) => hasPrediction(person, categories));
  const everyone = leaderboard(players, categories, night).map(withoutNominees);

  const result: SecondCount = {
    latest: night.latest,
    players: everyone.length,
    top: everyone.slice(0, 100),
    own: {},
    groups: {},
  };
  for (const line of everyone) {
    result.own[line.person] = line;
  }
  for (const group of groups) {
    const memberIds = new Set(group.members);
    const members = approved.filter((person) => memberIds.has(person.id));
    result.groups[group.id] = {
      rows: leaderboard(
        members.filter((person) => hasPrediction(person, categories)),
        categories,
        night,
      ),
      noPredictions: members
        .filter((person) => !hasPrediction(person, categories))
        .map((person) => person.id)
        .sort(compareIds),
    };
  }
  return result;
}

/** Goes through the announcements in order, noting the last real change. */
function replay(categories: Category[], announcements: Announcement[]): Night {
  const now: Winners = new Map();
  for (const category of categories) {
    now.set(category.id, []);
  }
  let latest: SecondCount['latest'] = null;
  let latestCategoryBefore: string[] = [];

  for (const announcement of announcements) {
    const had = now.get(announcement.category) ?? [];
    const winners = readWinners(categories, announcement);
    const added = winners.filter((id) => !had.includes(id));
    const replaced = had.filter((id) => !winners.includes(id));
    now.set(announcement.category, winners);

    if (added.length > 0 || replaced.length > 0) {
      latest = { category: announcement.category, winners, replaced };
      // In a tie entered in two steps, people who predicted the first Winner
      // would seem to drop when the second arrives, so go back to before both.
      const tieInTwoSteps = had.length > 0 && replaced.length === 0;
      latestCategoryBefore = tieInTwoSteps ? [] : had;
    }
  }

  const before: Winners = new Map(now);
  if (latest !== null) {
    before.set(latest.category, latestCategoryBefore);
  }
  return { now, before, latest };
}

function readWinners(categories: Category[], announcement: Announcement): string[] {
  const category = categories.find(({ id }) => id === announcement.category);
  if (category === undefined) {
    throw new Error(`There is no Category "${announcement.category}"`);
  }
  const winners: string[] = [];
  for (const id of announcement.winners) {
    const nominee = category.nominees.find((each) => each.id === id);
    if (nominee === undefined) {
      throw new Error(`"${id}" is not a Nominee of "${category.id}"`);
    }
    if (nominee.withdrawn !== true && !winners.includes(id)) {
      winners.push(id);
    }
  }
  return winners;
}

/** The Nominee picked in a Category, or null if it is blank or not valid. */
function pickIn(category: Category, picks: Picks | undefined): string | null {
  const pick = picks?.[category.id];
  const nominee = category.nominees.find(({ id }) => id === pick);
  return nominee === undefined ? null : nominee.id;
}

function hasPrediction(person: Person, categories: Category[]): boolean {
  return categories.some((category) => pickIn(category, person.ballot?.predictions) !== null);
}

function scoreOf(person: Person, categories: Category[], winners: Winners): Score {
  const score: Score = { points: 0, tiebreakNominees: [] };
  for (const category of categories) {
    const won = winners.get(category.id) ?? [];
    const prediction = pickIn(category, person.ballot?.predictions);
    const favorite = pickIn(category, person.ballot?.favorites);
    if (prediction !== null && won.includes(prediction)) {
      score.points += 1;
    } else if (favorite !== null && won.includes(favorite)) {
      score.tiebreakNominees.push(favorite);
    }
  }
  return score;
}

function isAhead(one: Score, other: Score): boolean {
  if (one.points !== other.points) {
    return one.points > other.points;
  }
  return one.tiebreakNominees.length > other.tiebreakNominees.length;
}

function placeOf(score: Score, everyone: Score[]): number {
  return 1 + everyone.filter((other) => isAhead(other, score)).length;
}

function leaderboard(players: Person[], categories: Category[], night: Night): GroupLine[] {
  const scored = players.map((person) => ({
    person,
    now: scoreOf(person, categories, night.now),
    before: scoreOf(person, categories, night.before),
  }));
  const scoresNow = scored.map(({ now }) => now);
  const scoresBefore = scored.map(({ before }) => before);

  // Without any Winner there were no places yet to move from.
  const hadPlaces = night.latest !== null && [...night.before.values()].some((winners) => winners.length > 0);

  return scored
    .map(({ person, now, before }) => ({
      person: person.id,
      points: now.points,
      place: placeOf(now, scoresNow),
      placeBefore: hadPlaces ? placeOf(before, scoresBefore) : null,
      gotLatest: gotLatest(person, categories, night.latest),
      tiebreak: now.tiebreakNominees.length,
      tiebreakNominees: now.tiebreakNominees,
    }))
    .sort((a, b) => a.place - b.place || compareIds(a.person, b.person));
}

function gotLatest(person: Person, categories: Category[], latest: SecondCount['latest']): boolean {
  const category = categories.find(({ id }) => id === latest?.category);
  if (latest === null || category === undefined) {
    return false;
  }
  const prediction = pickIn(category, person.ballot?.predictions);
  return prediction !== null && latest.winners.includes(prediction);
}

function withoutNominees(line: GroupLine): Line {
  return {
    person: line.person,
    points: line.points,
    place: line.place,
    placeBefore: line.placeBefore,
    gotLatest: line.gotLatest,
    tiebreak: line.tiebreak,
  };
}

function compareIds(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
