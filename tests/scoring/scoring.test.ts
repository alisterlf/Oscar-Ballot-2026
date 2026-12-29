import { describe, expect, it } from 'vitest';
import { buildLeaderboards, scoreBallot, type Announcement, type Ballot, type Person, type Row } from '../../scoring/scoring.ts';

/** Four Categories with the same three Nominees: "film-a" is Nominee "a" of the Category "film". */
const CATEGORIES = ['film', 'actor', 'song', 'short'].map((id) => ({ id, nominees: ['a', 'b', 'c'].map((nominee) => ({ id: `${id}-${nominee}` })) }));

/** What was sent on the night, such as "film a", "film b" for a correction, "film a b" for a tie and "film" for a Winner taken back. */
function night(...sent: string[]) {
  const announcements = sent.map((entry): Announcement => {
    const [category, ...winners] = entry.split(' ');
    return { category: category!, winners: winners.map((nominee) => `${category}-${nominee}`) };
  });
  return { categories: CATEGORIES, announcements };
}

/** Picks as "film a, song b": the Predictions, then the Favorites. */
function ballot(predictions: string, favorites = ''): Ballot {
  const picks = (text: string) =>
    Object.fromEntries(
      text
        .split(', ')
        .filter(Boolean)
        .map((pick) => [pick.split(' ')[0]!, pick.replace(' ', '-')]),
    );
  return { predictions: picks(predictions), favorites: picks(favorites) };
}

function approved(id: string, predictions: string, favorites = ''): Person {
  return { id, approval: 'approved', ballot: ballot(predictions, favorites) };
}

/** Each row as "place person points", with "+n" when n Favorites decide ties. */
function places(rows: Row[]): string[] {
  return rows.map(({ place, person, points, tiebreak }) => `${place} ${person} ${points}${tiebreak ? `+${tiebreak}` : ''}`);
}

describe('the score of one Ballot', () => {
  it('has 1 point for each correct Prediction, whatever the Category', () => {
    const score = scoreBallot(night('film a', 'actor b', 'song c'), ballot('film a, actor c, song c'));
    expect(score).toMatchObject({ points: 2, correct: ['film', 'song'] });
  });

  it('counts either Winner of a tied award, once', () => {
    const tie = night('film a b');
    expect(scoreBallot(tie, ballot('film a')).points).toBe(1);
    expect(scoreBallot(tie, ballot('film b')).points).toBe(1);
    expect(scoreBallot(tie, ballot('film c')).points).toBe(0);
  });

  it('has nothing for a Category without a Winner, or whose Winner was taken back', () => {
    expect(scoreBallot(night('film a', 'song b', 'song'), ballot('film b, song b, short c'))).toMatchObject({ points: 0, correct: [] });
  });

  it('forgets the Winner that was corrected', () => {
    const corrected = night('film a', 'actor a', 'film b');
    expect(scoreBallot(corrected, ballot('film a')).points).toBe(0);
    expect(scoreBallot(corrected, ballot('film b')).points).toBe(1);
  });

  it('tells every Favorite that won from the ones that decide ties, where the Prediction missed or is blank', () => {
    const score = scoreBallot(night('film a', 'actor b', 'song c', 'short a'), ballot('film a, actor a, short a', 'film a, actor b, song c, short b'));
    expect(score).toEqual({ points: 2, correct: ['film', 'short'], favoritesWon: ['film', 'actor', 'song'], tiebreakers: ['actor', 'song'] });
  });

  it('does not count the other Winner of a tied award for the tiebreak, because the Prediction was right', () => {
    expect(scoreBallot(night('film a b'), ballot('film a', 'film b'))).toMatchObject({ points: 1, favoritesWon: ['film'], tiebreakers: [] });
  });

  it('has nothing for a Withdrawn Nominee, even if it was sent as a Winner', () => {
    const { categories, announcements } = night('film a b');
    const [film, ...others] = categories;
    const withdrawn = { ...film!, nominees: film!.nominees.map((nominee) => ({ ...nominee, withdrawn: nominee.id === 'film-a' })) };
    const edition = { categories: [withdrawn, ...others], announcements };
    expect(scoreBallot(edition, ballot('film a', 'film a'))).toMatchObject({ points: 0, favoritesWon: [] });
    expect(scoreBallot(edition, ballot('film b')).points).toBe(1);
  });

  it('refuses a Winner that is not a Nominee of its Category, even one already corrected', () => {
    const wrongCategory = { categories: CATEGORIES, announcements: [{ category: 'film', winners: ['song-a'] }] };
    expect(() => scoreBallot(wrongCategory, ballot('film a'))).toThrow('"song-a" is not a Nominee of "film"');
    expect(() => scoreBallot(night('film z', 'film a'), ballot('film a'))).toThrow('"film-z" is not a Nominee of "film"');
    expect(() => scoreBallot(night('dance a'), ballot('film a'))).toThrow('"dance" is not a Category of this Edition');
  });
});

describe('places', () => {
  it('go by points', () => {
    const people = [approved('ana', 'film a'), approved('bia', 'film a, song b'), approved('caio', 'film c')];
    const { global } = buildLeaderboards(night('film a', 'song b'), people, []);
    expect(places(global.top)).toEqual(['1 bia 2', '2 ana 1', '3 caio 0']);
  });

  it('go by the Favorites that won where the Prediction missed, on equal points', () => {
    const people = [approved('ana', 'film a, song c', 'film a, song c'), approved('bia', 'film a, song c', 'film b, song b')];
    const { global } = buildLeaderboards(night('film a', 'song b'), people, []);
    expect(places(global.top)).toEqual(['1 bia 1+1', '2 ana 1']);
  });

  it('are shared by people still level, and the next one is skipped', () => {
    const people = [approved('dora', 'film b'), approved('caio', 'film a'), approved('ana', 'film a, song b'), approved('bia', 'film a')];
    const { global } = buildLeaderboards(night('film a', 'song b'), people, []);
    expect(places(global.top)).toEqual(['1 ana 2', '2 bia 1', '2 caio 1', '4 dora 0']);
  });
});

describe('who is on the global Leaderboard', () => {
  const people: Person[] = [
    approved('ana', 'film b'),
    { id: 'bia', approval: 'pending', ballot: ballot('film a') },
    { id: 'caio', approval: 'blocked', ballot: ballot('film a') },
    approved('dora', '', 'film a'),
    { id: 'enzo', approval: 'approved' },
  ];

  it('is every Approved User with a Prediction', () => {
    const { global } = buildLeaderboards(night('film a'), people, []);
    expect(places(global.top)).toEqual(['1 ana 0']);
    expect(global.players).toBe(1);
  });

  it('counts a Prediction for a Nominee withdrawn later, but not one for a Nominee that is gone', () => {
    const edition = night('film a');
    edition.categories = [{ id: 'film', nominees: [{ id: 'film-a' }, { id: 'film-b', withdrawn: true }] } as (typeof CATEGORIES)[number]];
    const { global } = buildLeaderboards(edition, [approved('ana', 'film b'), approved('bia', 'film z'), approved('caio', 'dance a')], []);
    expect(places(global.top)).toEqual(['1 ana 0']);
  });
});

describe("a Group's Leaderboard", () => {
  const people: Person[] = [
    approved('ana', 'film a, song b'),
    approved('bia', 'film b', 'film a'),
    approved('caio', 'film a'),
    approved('dora', ''),
    { id: 'enzo', approval: 'approved' },
    { id: 'fabi', approval: 'pending', ballot: ballot('film a') },
    { id: 'gui', approval: 'blocked' },
  ];
  const results = night('film a', 'song b');

  it('has places among its own members', () => {
    const { groups } = buildLeaderboards(results, people, [
      { id: 'family', members: ['caio', 'bia'] },
      { id: 'friends', members: ['bia', 'ana'] },
    ]);
    expect(places(groups.get('family')!.rows)).toEqual(['1 caio 1', '2 bia 0+1']);
    expect(places(groups.get('friends')!.rows)).toEqual(['1 ana 2', '2 bia 0+1']);
  });

  it('leaves people without Predictions apart, without a place', () => {
    const { groups } = buildLeaderboards(results, people, [{ id: 'family', members: ['enzo', 'dora', 'ana'] }]);
    expect(places(groups.get('family')!.rows)).toEqual(['1 ana 2']);
    expect(groups.get('family')!.noPredictions).toEqual(['dora', 'enzo']);
  });

  it('never shows a Pending or Blocked User, or someone who erased their account', () => {
    const { groups } = buildLeaderboards(results, people, [{ id: 'family', members: ['fabi', 'gui', 'gone', 'ana'] }]);
    expect(groups.get('family')).toMatchObject({ rows: [{ person: 'ana' }], noPredictions: [] });
  });

  it('says which Favorites decide ties, in the order of the Categories', () => {
    const [both] = buildLeaderboards(night('song b', 'film a c'), [approved('ana', 'film b, short a', 'song b, film c')], [{ id: 'family', members: ['ana'] }]).groups.get(
      'family',
    )!.rows;
    expect(both).toMatchObject({ tiebreak: 2, tiebreakNominees: ['film-c', 'song-b'] });
  });
});

describe('the latest change', () => {
  const people = [approved('ana', 'film a'), approved('bia', 'film b, song b'), approved('caio', 'film c, song a')];
  const latest = (...sent: string[]) => {
    const { latest, global } = buildLeaderboards(night(...sent), people, []);
    return { latest, got: global.top.filter(({ gotLatest }) => gotLatest).map(({ person }) => person) };
  };

  it('is nothing before the first Winner', () => {
    expect(latest()).toEqual({ latest: null, got: [] });
  });

  it('is the last Winner sent, with who got it', () => {
    expect(latest('film a', 'song b')).toEqual({ latest: { category: 'song', winners: ['song-b'], replaced: [] }, got: ['bia'] });
  });

  it('has the Winner that a correction replaced', () => {
    expect(latest('film a', 'song b', 'film b')).toEqual({ latest: { category: 'film', winners: ['film-b'], replaced: ['film-a'] }, got: ['bia'] });
  });

  it('is a tied award, once its second Winner is sent, with everyone who got either', () => {
    expect(latest('film a', 'film a b')).toEqual({ latest: { category: 'film', winners: ['film-a', 'film-b'], replaced: [] }, got: ['ana', 'bia'] });
  });

  it('has the Winner that left a tied award', () => {
    expect(latest('film a b', 'film b')).toEqual({ latest: { category: 'film', winners: ['film-b'], replaced: ['film-a'] }, got: ['bia'] });
  });

  it('is a Winner taken back', () => {
    expect(latest('song b', 'film a', 'film')).toEqual({ latest: { category: 'film', winners: [], replaced: ['film-a'] }, got: [] });
  });

  it('is not the same Winner sent again', () => {
    expect(latest('film a b', 'song b', 'film b a').latest?.category).toBe('song');
  });
});

describe('the place before the latest change', () => {
  /** Each row as "person before>now". */
  const moves = (rows: Row[]) => rows.map(({ person, place, placeBefore }) => `${person} ${placeBefore}>${place}`);
  const people = [approved('ana', 'film a, song a'), approved('bia', 'film b, song a, actor b'), approved('caio', 'film c, actor c')];
  const after = (...sent: string[]) => moves(buildLeaderboards(night(...sent), people, []).global.top);

  it('is none for the first Winner, because there were no places yet', () => {
    expect(after('film a')).toEqual(['ana null>1', 'bia null>2', 'caio null>2']);
  });

  it('is the one from before the latest Category', () => {
    expect(after('film a', 'actor b', 'song a')).toEqual(['ana 1>1', 'bia 1>1', 'caio 3>3']);
    expect(after('film c', 'actor b', 'song a')).toEqual(['bia 1>1', 'ana 3>2', 'caio 1>2']);
  });

  it('is the one the wrong Winner gave, after a correction', () => {
    expect(after('actor c', 'film a', 'film b')).toEqual(['bia 3>1', 'caio 1>1', 'ana 1>3']);
  });

  it('is the one from before the Category, once the second Winner of a tied award is sent', () => {
    // Bia only seems to pass Ana if the first Winner counts as already there.
    expect(after('song a', 'film a', 'film a b')).toEqual(['ana 1>1', 'bia 1>1', 'caio 3>3']);
  });

  it('ignores what other Categories did between the two Winners of a tied award', () => {
    expect(after('song a', 'film a', 'actor b', 'film a b')).toEqual(['bia 1>1', 'ana 2>2', 'caio 3>3']);
  });

  it('is none again if the first Category of the night turns out tied', () => {
    expect(after('film a', 'film a b')).toEqual(['ana null>1', 'bia null>1', 'caio null>3']);
  });

  it('counts only the people in the Group', () => {
    const { groups } = buildLeaderboards(night('actor c', 'film a', 'film b'), people, [{ id: 'family', members: ['ana', 'bia'] }]);
    expect(moves(groups.get('family')!.rows)).toEqual(['bia 2>1', 'ana 1>2']);
  });
});

describe('the global Leaderboard with many people', () => {
  const id = (number: number) => `person-${String(number).padStart(3, '0')}`;
  // 98 people with 2 points, 10 with 1 and 42 with none.
  const people = Array.from({ length: 150 }, (_, index) => approved(id(index + 1), index < 98 ? 'film a, song a' : index < 108 ? 'film a' : 'film b'));
  const { global, own } = buildLeaderboards(night('film a', 'song a'), people, []);

  it('stops at 100, even in the middle of a shared place', () => {
    expect(global.players).toBe(150);
    expect(global.top).toHaveLength(100);
    expect(places(global.top.slice(97))).toEqual(['1 person-098 2', '99 person-099 1', '99 person-100 1']);
  });

  it('still gives everyone their own place', () => {
    expect(own.size).toBe(150);
    expect(places([own.get(id(1))!, own.get(id(101))!, own.get(id(150))!])).toEqual(['1 person-001 2', '99 person-101 1', '109 person-150 0']);
  });
});
