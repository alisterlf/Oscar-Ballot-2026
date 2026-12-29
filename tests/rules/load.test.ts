import type { Firestore } from '@google-cloud/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, readNominees, saveImages, saveNominees } from '../../load/database.ts';
import { readEditionFiles, toNomineeList } from '../../load/edition-file.ts';

let database: Firestore;
beforeAll(() => {
  database = openDatabase('demo-awards-ballot');
});
beforeEach(() => database.recursiveDelete(database.collection('nominees')));
afterAll(() => database.terminate());

const list = () => toNomineeList(readEditionFiles().get('2026')!);
const savedAt = async () => (await database.doc('nominees/2026').get()).updateTime;

describe('loading the 2026 Nominees', () => {
  it('saves the whole list', async () => {
    expect(await saveNominees(database, '2026', list())).toBe(true);
    expect(await readNominees(database, '2026')).toEqual(list());
  });

  it('changes nothing the second time', async () => {
    await saveNominees(database, '2026', list());
    const first = await savedAt();
    expect(await saveNominees(database, '2026', list())).toBe(false);
    expect(await savedAt()).toEqual(first);
  });

  it('replaces the list after a correction', async () => {
    await saveNominees(database, '2026', list());
    const corrected = list();
    corrected.films[0].title['pt-BR'] = 'Um Amigo de Dorothy';
    delete corrected.films[1].imdb;
    expect(await saveNominees(database, '2026', corrected)).toBe(true);
    expect(await readNominees(database, '2026')).toEqual(corrected);
  });

  it('keeps the image addresses in another document, with the date they expire', async () => {
    const expiresAt = new Date('2027-06-21T14:00:00Z');
    await saveImages(database, '2026', { films: { sinners: '/a.jpg' }, nominees: {} }, expiresAt);
    const saved = (await database.doc('images/2026').get()).data()!;
    expect({ ...saved, expiresAt: saved['expiresAt'].toDate() }).toEqual({ films: { sinners: '/a.jpg' }, nominees: {}, expiresAt });
  });
});
