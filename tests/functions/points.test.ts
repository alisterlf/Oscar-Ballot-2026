import { beforeEach, describe, expect, it } from 'vitest';
import {
  countEverythingAgain,
  enterWinners,
  prepareLeaderboards,
  type Night,
  type Points,
  type Records,
  type Role,
  type Saved,
  type Sent,
} from '../../functions/src/points/points.ts';

const LOCK = new Date('2027-03-14T22:55:00Z');
const CEREMONY = new Date('2027-03-14T23:00:00Z');
const at = (time: string) => new Date(`2027-03-15T${time}:00Z`);

const CATEGORIES = [
  { id: 'sound', nominees: [{ id: 'sound-f1' }, { id: 'sound-sinners' }, { id: 'sound-sirat' }] },
  { id: 'casting', nominees: [{ id: 'casting-hamnet' }, { id: 'casting-sinners' }, { id: 'casting-gone', withdrawn: true }] },
];
const card = (displayName: string) => ({ displayName, photoUrl: `https://example.com/${displayName.toLowerCase()}.jpg` });

/** The database, in memory. */
class FakePoints implements Points, Records {
  roles: Record<string, Role> = { admin: 'admin', helper: 'scorekeeper' };
  ceremonyAt: Date | null = CEREMONY;
  announcements: Sent[] = [];
  readonly cards = new Map([
    ['ana', card('Ana')],
    ['bia', card('Bia')],
    ['caio', card('Caio')],
  ]);
  readonly ballots = new Map<string, Night['ballots'] extends Map<string, infer Ballot> ? Ballot : never>([
    ['ana', { predictions: { sound: 'sound-f1', casting: 'casting-hamnet' }, favorites: { casting: 'casting-sinners' } }],
    ['bia', { predictions: { sound: 'sound-sinners', casting: 'casting-sinners' }, favorites: {} }],
  ]);
  groups = [{ id: 'family', members: ['ana', 'caio'] }];
  saved: Saved | null = null;

  private started = 0;
  /** Runs once, right after the next count read everything. */
  meanwhile: (() => Promise<void>) | null = null;

  together<T>(work: (records: Records) => Promise<T>): Promise<T> {
    return work(this);
  }
  async role(id: string) {
    return this.roles[id] ?? null;
  }
  async edition(edition: string) {
    return edition === '2027' ? { ceremonyAt: this.ceremonyAt, announcements: this.announcements } : null;
  }
  async categories() {
    return CATEGORIES;
  }
  saveAnnouncements(_: string, announcements: Sent[]) {
    this.announcements = announcements;
  }
  async startCount() {
    return ++this.started;
  }
  async counted() {
    return this.saved ? ['2027'] : [];
  }
  async isCounted() {
    return !!this.saved;
  }
  async read(): Promise<Night> {
    const night = structuredClone({ categories: CATEGORIES, announcements: this.announcements, cards: this.cards, ballots: this.ballots, groups: this.groups });
    const { meanwhile } = this;
    this.meanwhile = null;
    await meanwhile?.();
    return night;
  }
  async save(_: string, count: number, saved: Saved) {
    if (count === this.started) this.saved = saved;
  }
}

let points: FakePoints;
beforeEach(() => {
  points = new FakePoints();
});
const enter = (category: unknown, winners: unknown, { by = 'admin', now = at('00:10'), edition = '2027' as unknown } = {}) =>
  enterWinners({ edition, category, winners }, by, points, now);
const everyone = () => points.saved!.everyone.rows.map(({ displayName, place, points }) => [displayName, place, points]);

describe('entering a Winner', () => {
  it('saves it with its time, and counts the points of everyone who is playing', async () => {
    await enter('sound', ['sound-f1']);
    expect(points.announcements).toEqual([{ category: 'sound', winners: ['sound-f1'], at: at('00:10') }]);
    expect(points.saved!.everyone).toEqual({
      players: 2,
      latest: { category: 'sound', winners: ['sound-f1'], replaced: [], at: at('00:10') },
      rows: [
        { person: 'ana', ...card('Ana'), place: 1, placeBefore: null, points: 1, tiebreak: 0, gotLatest: true },
        { person: 'bia', ...card('Bia'), place: 2, placeBefore: null, points: 0, tiebreak: 0, gotLatest: false },
      ],
    });
  });

  it('can be done by a Scorekeeper', async () => {
    await enter('sound', ['sound-f1'], { by: 'helper' });
    expect(points.announcements).toHaveLength(1);
  });

  // The role comes from the database each time, so someone who is no longer a Scorekeeper is refused at once.
  it('is refused for anyone else', async () => {
    await expect(enter('sound', ['sound-f1'], { by: 'ana' })).rejects.toMatchObject({ reason: 'not-allowed' });
    points.roles['helper'] = null;
    await expect(enter('sound', ['sound-f1'], { by: 'helper' })).rejects.toMatchObject({ reason: 'not-allowed' });
    expect([points.announcements, points.saved]).toEqual([[], null]);
  });

  // Whoever can still pick would see the answer.
  it('is refused until the Lock', async () => {
    await expect(enter('sound', ['sound-f1'], { now: new Date(+LOCK - 1) })).rejects.toMatchObject({ reason: 'before-lock' });
    points.ceremonyAt = null;
    await expect(enter('sound', ['sound-f1'])).rejects.toMatchObject({ reason: 'before-lock' });
    points.ceremonyAt = CEREMONY;
    await enter('sound', ['sound-f1'], { now: LOCK });
    expect(points.announcements).toHaveLength(1);
  });

  // One Winner that is not a Nominee of its Category would stop the count for everyone.
  it.each([
    ['a Nominee of another Category', 'sound', ['casting-hamnet']],
    ['one right Winner beside a wrong one', 'sound', ['sound-f1', 'nobody']],
    ['a Withdrawn Nominee', 'casting', ['casting-gone']],
    ['the same Winner twice', 'sound', ['sound-f1', 'sound-f1']],
    ['a Winner that is not in a list', 'sound', 'sound-f1'],
    ['a Winner that is not a text', 'sound', [{ id: 'sound-f1' }]],
    ['a Category that does not exist', 'dancing', ['sound-f1']],
    ['no Category', undefined, []],
  ])('refuses %s', async (_, category, winners) => {
    await expect(enter(category, winners)).rejects.toMatchObject({ reason: 'invalid' });
    expect([points.announcements, points.saved]).toEqual([[], null]);
  });

  it.each([['2031'], [null], ['2027/ballots/ana'], ['']])('refuses the Edition %j', async (edition) => {
    await expect(enter('sound', ['sound-f1'], { edition })).rejects.toMatchObject({ reason: 'invalid' });
  });
});

describe('changing what was sent', () => {
  beforeEach(() => enter('casting', ['casting-hamnet'], { now: at('00:05') }));

  it('gives the point to whoever predicted either Winner of a tie, also when the second one comes later', async () => {
    await enter('casting', ['casting-hamnet', 'casting-sinners']);
    expect(everyone()).toEqual([
      ['Ana', 1, 1],
      ['Bia', 1, 1],
    ]);
    expect(points.saved!.everyone.latest).toMatchObject({ winners: ['casting-hamnet', 'casting-sinners'], replaced: [] });
  });

  it('counts a correction from the start, and says what it replaced', async () => {
    await enter('casting', ['casting-sinners']);
    expect(everyone()).toEqual([
      ['Bia', 1, 1],
      ['Ana', 2, 0],
    ]);
    expect(points.saved!.everyone.latest).toEqual({ category: 'casting', winners: ['casting-sinners'], replaced: ['casting-hamnet'], at: at('00:10') });
    expect(points.announcements).toHaveLength(2);
  });

  it('takes a Winner back, and keeps the others', async () => {
    await enter('sound', ['sound-sinners'], { now: at('00:07') });
    await enter('casting', []);
    expect(everyone()).toEqual([
      ['Bia', 1, 1],
      ['Ana', 2, 0],
    ]);
    expect(points.saved!.everyone.latest).toMatchObject({ category: 'casting', winners: [], replaced: ['casting-hamnet'] });
  });

  // As before the first Winner: there are no places to show.
  it('leaves nobody with a place when the only Winner is taken back', async () => {
    await enter('casting', []);
    expect(points.saved).toEqual({
      everyone: { players: 2, latest: { category: 'casting', winners: [], replaced: ['casting-hamnet'], at: at('00:10') }, rows: [] },
      groups: new Map(),
      places: new Map(),
    });
  });

  // The phone tries again when it cannot tell whether the first try arrived.
  it('adds nothing to the history when nothing changed, but still counts', async () => {
    points.saved = null;
    await enter('casting', ['casting-hamnet']);
    await enter('sound', []);
    expect(points.announcements).toHaveLength(1);
    expect(everyone()).toHaveLength(2);
  });
});

describe('the Leaderboards', () => {
  it('has one per Group, with the Favorites that decide ties and whoever has no Predictions', async () => {
    points.groups.push({ id: 'work', members: ['bia', 'ana'] });
    await enter('casting', ['casting-sinners']);
    const { family, work } = Object.fromEntries(points.saved!.groups);
    expect(family).toEqual({
      latest: points.saved!.everyone.latest,
      rows: [{ person: 'ana', ...card('Ana'), place: 1, placeBefore: null, points: 0, tiebreak: 1, gotLatest: false, tiebreakNominees: ['casting-sinners'] }],
      noPredictions: [{ person: 'caio', ...card('Caio') }],
    });
    expect(work!.rows.map(({ person, place }) => [person, place])).toEqual([
      ['bia', 1],
      ['ana', 2],
    ]);
  });

  it('works with no Groups at all', async () => {
    points.groups = [];
    await enter('sound', ['sound-f1']);
    expect(points.saved!.groups.size).toBe(0);
    expect(everyone()).toHaveLength(2);
  });

  // Phones may read only their own, so it has no name in it.
  it('has the own place of everyone who is playing', async () => {
    await enter('sound', ['sound-f1']);
    expect(Object.fromEntries(points.saved!.places)).toEqual({
      ana: { person: 'ana', place: 1, placeBefore: null, points: 1, tiebreak: 0, gotLatest: true },
      bia: { person: 'bia', place: 2, placeBefore: null, points: 0, tiebreak: 0, gotLatest: false },
    });
  });

  it('leaves out whoever is not approved, even with a Ballot', async () => {
    points.ballots.set('duda', { predictions: { sound: 'sound-f1' }, favorites: {} });
    await enter('sound', ['sound-f1']);
    expect([points.saved!.everyone.players, points.saved!.places.has('duda')]).toEqual([2, false]);
  });
});

describe('counting again', () => {
  it('leaves out someone who is gone, and everyone below moves up', async () => {
    await enter('sound', ['sound-f1']);
    points.cards.delete('ana');
    await countEverythingAgain(points);
    expect(everyone()).toEqual([['Bia', 1, 0]]);
    expect(points.saved!.places.has('ana')).toBe(false);
  });

  it('does nothing before an Edition has Leaderboards', async () => {
    await countEverythingAgain(points);
    expect(points.saved).toBeNull();
  });

  // The check that runs every five minutes asks for them.
  it('makes the first Leaderboards after the Lock, which only say how many people are playing', async () => {
    const afterLock = (seconds: number) => prepareLeaderboards({ id: '2027', lock: LOCK }, new Date(+LOCK + seconds * 1000), points);
    expect(await afterLock(10)).toBeNull();
    expect(points.saved).toBeNull();
    expect(await afterLock(60)).toBe('made the first Leaderboards, for 2 people');
    expect(points.saved).toEqual({ everyone: { players: 2, latest: null, rows: [] }, groups: new Map(), places: new Map() });
  });

  it('makes the first ones only once', async () => {
    await enter('sound', ['sound-f1']);
    points.ballots.clear();
    expect(await prepareLeaderboards({ id: '2027', lock: LOCK }, at('00:20'), points)).toBeNull();
    expect(everyone()).toHaveLength(2);
  });
});

describe('two changes at the same time', () => {
  it('both count, when the second one is faster', async () => {
    points.meanwhile = () => enter('sound', ['sound-sinners'], { by: 'helper' });
    await enter('casting', ['casting-sinners']);
    expect(points.announcements.map(({ category }) => category)).toEqual(['casting', 'sound']);
    expect(everyone()).toEqual([
      ['Bia', 1, 2],
      ['Ana', 2, 0],
    ]);
  });

  it('never bring back someone who was blocked during a count', async () => {
    points.meanwhile = async () => {
      points.saved = { everyone: { players: 2, latest: null, rows: [] }, groups: new Map(), places: new Map() };
      points.cards.delete('ana');
      await countEverythingAgain(points);
    };
    await enter('sound', ['sound-f1']);
    expect(everyone()).toEqual([['Bia', 1, 0]]);
  });
});
