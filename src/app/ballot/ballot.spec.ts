import type { Category } from '../nominees/nominee-list';
import { emptyBallot, nextUnfinished, pickIn, unfinished, withChange } from './ballot';

const category = (id: string, ...nominees: { id: string; withdrawn?: boolean }[]): Category => ({
  id,
  name: { 'en-US': id, 'pt-BR': id },
  nominates: 'film',
  nominees: nominees.map((nominee) => ({ film: 'any', credits: [], ...nominee })),
});
const sound = category('sound', { id: 'sound-f1' }, { id: 'sound-sirat' });
const casting = category('casting', { id: 'casting-hamnet' }, { id: 'casting-out', withdrawn: true });
const picture = category('picture', { id: 'picture-f1' });
const all = [sound, casting, picture];

const full = (...ids: Category[]) =>
  ids.reduce(
    (ballot, { id, nominees }) =>
      withChange(withChange(ballot, { category: id, pick: 'prediction', nominee: nominees[0].id }), { category: id, pick: 'favorite', nominee: nominees[0].id }),
    emptyBallot(),
  );

describe('changing a Ballot', () => {
  it('keeps the Prediction and the Favorite apart', () => {
    const ballot = withChange(withChange(emptyBallot(), { category: 'sound', pick: 'prediction', nominee: 'sound-f1' }), {
      category: 'sound',
      pick: 'favorite',
      nominee: 'sound-sirat',
    });
    expect(ballot).toEqual({ predictions: { sound: 'sound-f1' }, favorites: { sound: 'sound-sirat' } });
  });

  it('replaces the pick of the same Category, and leaves the old Ballot alone', () => {
    const before = withChange(emptyBallot(), { category: 'sound', pick: 'prediction', nominee: 'sound-f1' });
    expect(withChange(before, { category: 'sound', pick: 'prediction', nominee: 'sound-sirat' }).predictions).toEqual({ sound: 'sound-sirat' });
    expect(before.predictions).toEqual({ sound: 'sound-f1' });
  });

  it('can take a pick back', () => {
    expect(withChange(full(sound), { category: 'sound', pick: 'favorite', nominee: null })).toEqual({ predictions: { sound: 'sound-f1' }, favorites: {} });
  });
});

describe('what is in a Ballot', () => {
  it('finds the Nominee', () => expect(pickIn(full(sound), sound, 'prediction')?.id).toBe('sound-f1'));
  it('has nothing for a Nominee that was withdrawn or left the list', () => {
    const ballot = { predictions: { casting: 'casting-out' }, favorites: { casting: 'casting-gone' } };
    expect(pickIn(ballot, casting, 'prediction')).toBeNull();
    expect(pickIn(ballot, casting, 'favorite')).toBeNull();
  });
});

describe('what is missing', () => {
  it('is every Category in an empty Ballot', () => expect(unfinished(emptyBallot(), all)).toEqual(all));
  it('includes a Category with only one of the two picks', () => {
    const ballot = withChange(full(...all), { category: 'casting', pick: 'favorite', nominee: null });
    expect(unfinished(ballot, all)).toEqual([casting]);
  });
  it('is nothing once both picks are everywhere', () => expect(unfinished(full(...all), all)).toEqual([]));
});

describe('the next Category', () => {
  it('is the next one with something missing', () => expect(nextUnfinished(full(casting), all, 'sound')).toBe(picture));
  it('goes around the end of the list', () => expect(nextUnfinished(emptyBallot(), all, 'picture')).toBe(sound));
  it('is never the one the person is in', () => expect(nextUnfinished(full(sound, casting), all, 'picture')).toBeNull());
  it('is none when the Ballot is full', () => expect(nextUnfinished(full(...all), all, 'sound')).toBeNull());
});
