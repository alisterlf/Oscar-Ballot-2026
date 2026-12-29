import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PHOTO = 'https://example.com/ana.jpg';
let database: RulesTestEnvironment;

beforeAll(async () => {
  database = await initializeTestEnvironment({
    projectId: 'demo-awards-ballot',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
beforeEach(async () => {
  await database.clearFirestore();
  await database.withSecurityRulesDisabled(async (admin) => {
    await setDoc(doc(admin.firestore(), 'editions/2027'), { ceremonyAt: Timestamp.now() });
    await setDoc(doc(admin.firestore(), 'users/bia'), { ...profile(), displayName: 'Bia' });
  });
});
afterAll(() => database.cleanup());

const stranger = () => database.unauthenticatedContext().firestore();
const ana = () => database.authenticatedContext('ana', { picture: PHOTO }).firestore();
const bia = () => database.authenticatedContext('bia', { picture: PHOTO }).firestore();
const noPhoto = () => database.authenticatedContext('ana').firestore();
const profile = () => ({
  displayName: 'Ana',
  photoUrl: PHOTO as string | null,
  language: 'pt-BR',
  approval: 'pending',
  joinedAt: serverTimestamp() as unknown,
});

describe('an Edition', () => {
  it('can be read by anyone signed in', () => assertSucceeds(getDoc(doc(ana(), 'editions/2027'))));
  it('cannot be read without signing in', () => assertFails(getDoc(doc(stranger(), 'editions/2027'))));
  it('cannot be changed from the app', async () => {
    await assertFails(setDoc(doc(ana(), 'editions/2027'), { ceremonyAt: Timestamp.now() }));
    await assertFails(deleteDoc(doc(ana(), 'editions/2027')));
  });
});

describe('the Nominee list', () => {
  beforeEach(() => database.withSecurityRulesDisabled((admin) => setDoc(doc(admin.firestore(), 'nominees/2026'), { categories: [], films: [] })));

  it('can be read by anyone signed in, even before it is loaded', async () => {
    await assertSucceeds(getDoc(doc(ana(), 'nominees/2026')));
    await assertSucceeds(getDoc(doc(ana(), 'nominees/2027')));
  });
  it('cannot be read without signing in', () => assertFails(getDoc(doc(stranger(), 'nominees/2026'))));
  it('cannot be changed from the app', async () => {
    await assertFails(setDoc(doc(ana(), 'nominees/2026'), { categories: [], films: [] }));
    await assertFails(setDoc(doc(ana(), 'nominees/2027'), { categories: [], films: [] }));
    await assertFails(updateDoc(doc(ana(), 'nominees/2026'), { films: ['another'] }));
    await assertFails(deleteDoc(doc(ana(), 'nominees/2026')));
  });
});

describe('the image addresses', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const expiring = (days: number) => ({ films: {}, nominees: {}, expiresAt: Timestamp.fromMillis(Date.now() + days * DAY) });
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (admin) => {
      await setDoc(doc(admin.firestore(), 'images/2026'), expiring(1));
      await setDoc(doc(admin.firestore(), 'images/2025'), expiring(-1));
    }),
  );

  it('can be read by anyone signed in, even when there are none', async () => {
    await assertSucceeds(getDoc(doc(ana(), 'images/2026')));
    await assertSucceeds(getDoc(doc(ana(), 'images/2027')));
  });
  it('cannot be read after they expire', () => assertFails(getDoc(doc(ana(), 'images/2025'))));
  it('cannot be read without signing in', () => assertFails(getDoc(doc(stranger(), 'images/2026'))));
  it('cannot be changed from the app', async () => {
    await assertFails(setDoc(doc(ana(), 'images/2026'), expiring(2)));
    await assertFails(deleteDoc(doc(ana(), 'images/2026')));
  });
});

describe('a Ballot', () => {
  const MINUTE = 60_000;
  const picks = (changes: object = {}) => ({ predictions: { sound: 'sound-f1' }, savedAt: serverTimestamp(), ...changes });
  const save = (person: ReturnType<typeof ana>, path: string, changes?: object) => setDoc(doc(person, path), picks(changes), { merge: true });
  const inMinutes = (minutes: number) => Timestamp.fromMillis(Date.now() + minutes * MINUTE);
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (admin) => {
      await setDoc(doc(admin.firestore(), 'editions/2026'), { ceremonyAt: inMinutes(60) });
      await setDoc(doc(admin.firestore(), 'editions/2025'), { ceremonyAt: inMinutes(4) });
      await setDoc(doc(admin.firestore(), 'editions/2024'), { liveUpdates: false });
      await setDoc(doc(admin.firestore(), 'editions/2025/ballots/bia'), { predictions: { sound: 'sound-f1' } });
    }),
  );

  it('is saved by its owner, one pick after the other', async () => {
    await assertSucceeds(save(bia(), 'editions/2026/ballots/bia'));
    await assertSucceeds(save(bia(), 'editions/2026/ballots/bia', { predictions: {}, favorites: { casting: 'casting-hamnet' } }));
    await assertSucceeds(save(bia(), 'editions/2026/ballots/bia', { predictions: { sound: deleteField() } }));
  });
  it('can be read by its owner, even before it exists and after the Lock', async () => {
    await assertSucceeds(getDoc(doc(bia(), 'editions/2026/ballots/bia')));
    await assertSucceeds(getDoc(doc(bia(), 'editions/2025/ballots/bia')));
  });
  it('cannot be read or changed by anyone else', async () => {
    await assertFails(getDoc(doc(ana(), 'editions/2026/ballots/bia')));
    await assertFails(getDoc(doc(stranger(), 'editions/2026/ballots/bia')));
    await assertFails(getDocs(collection(bia(), 'editions/2026/ballots')));
    await assertFails(save(ana(), 'editions/2026/ballots/bia'));
    await assertFails(save(stranger(), 'editions/2026/ballots/bia'));
  });
  it('needs its owner to have joined', () => assertFails(save(ana(), 'editions/2026/ballots/ana')));
  it('is closed from five minutes before the Ceremony on', () => assertFails(save(bia(), 'editions/2025/ballots/bia')));
  it('is closed while the Ceremony has no date, or there is no such Edition', async () => {
    await assertFails(save(bia(), 'editions/2024/ballots/bia'));
    await assertFails(save(bia(), 'editions/2023/ballots/bia'));
  });
  it('cannot be erased from the app', async () => {
    await assertSucceeds(save(bia(), 'editions/2026/ballots/bia'));
    await assertFails(deleteDoc(doc(bia(), 'editions/2026/ballots/bia')));
  });
  it.each([
    ['another field', { points: 24 }],
    ['a made-up time', { savedAt: Timestamp.fromMillis(0) }],
    ['picks that are not a list', { predictions: 'all of them' }],
    ['too many picks', { favorites: Object.fromEntries(Array.from({ length: 31 }, (_, index) => [`c${index}`, 'x'])) }],
    ['very long picks', { favorites: { sound: 'x'.repeat(3001) } }],
  ])('refuses %s', (_, changes) => assertFails(save(bia(), 'editions/2026/ballots/bia', changes)));
});

describe('the Watched marks', () => {
  const mark = (person: ReturnType<typeof ana>, path: string, films: unknown = { sinners: true }) => setDoc(doc(person, path), { films }, { merge: true });
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (admin) => {
      await setDoc(doc(admin.firestore(), 'editions/2026'), { ceremonyAt: Timestamp.fromMillis(Date.now() + 60 * 60_000) });
      await setDoc(doc(admin.firestore(), 'editions/2027/watched/bia'), { films: { f1: true } });
    }),
  );

  // The Ceremony of 2027 has started, in these tests.
  it.each(['2026', '2027'])('are changed by their owner, before and after the Lock: %s', async (edition) => {
    await assertSucceeds(mark(bia(), `editions/${edition}/watched/bia`));
    await assertSucceeds(mark(bia(), `editions/${edition}/watched/bia`, { hamnet: true }));
    await assertSucceeds(mark(bia(), `editions/${edition}/watched/bia`, { sinners: deleteField() }));
  });
  it('can have nothing in them', () => assertSucceeds(mark(bia(), 'editions/2026/watched/bia', { sinners: deleteField() })));
  it('can be read by their owner, even before they exist and after the Lock', async () => {
    await assertSucceeds(getDoc(doc(bia(), 'editions/2026/watched/bia')));
    await assertSucceeds(getDoc(doc(bia(), 'editions/2027/watched/bia')));
  });
  it('cannot be read or changed by anyone else, also after the Lock', async () => {
    for (const person of [ana(), stranger()]) {
      await assertFails(getDoc(doc(person, 'editions/2027/watched/bia')));
      await assertFails(mark(person, 'editions/2027/watched/bia'));
    }
    await assertFails(getDocs(collection(bia(), 'editions/2027/watched')));
  });
  it('need their owner to have joined', () => assertFails(mark(ana(), 'editions/2026/watched/ana')));
  it('need the Edition to exist', () => assertFails(mark(bia(), 'editions/2023/watched/bia')));
  it('cannot be erased from the app', () => assertFails(deleteDoc(doc(bia(), 'editions/2027/watched/bia'))));
  it('refuse another field', () => assertFails(setDoc(doc(bia(), 'editions/2026/watched/bia'), { films: {}, public: true })));
  it.each([
    ['marks that are not a list', 'all of them'],
    ['anything else in place of a mark', { sinners: 'twice' }],
    ['too many Films', Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`f${index}`, true]))],
    ['very long Films', Object.fromEntries(Array.from({ length: 60 }, (_, index) => [`${'x'.repeat(100)}${index}`, true]))],
  ])('refuse %s', (_, films) => assertFails(mark(bia(), 'editions/2026/watched/bia', films)));
});

describe('joining', () => {
  const join = (changes: object) => setDoc(doc(ana(), 'users/ana'), { ...profile(), ...changes });

  it('creates the person as a Pending User', () => assertSucceeds(join({})));
  it('works for someone without a Google photo', () => assertSucceeds(setDoc(doc(noPhoto(), 'users/ana'), { ...profile(), photoUrl: null })));
  it('needs a sign-in', () => assertFails(setDoc(doc(stranger(), 'users/ana'), profile())));
  it('cannot be done for someone else', () => assertFails(setDoc(doc(ana(), 'users/caio'), profile())));
  it('cannot approve the person', () => assertFails(join({ approval: 'approved' })));
  it('takes a name of up to 30 characters', () => assertSucceeds(join({ displayName: 'a'.repeat(30) })));
  it.each(['', ' ', ' Ana', 'a'.repeat(31), 7])('refuses the name %j', (displayName) => assertFails(join({ displayName })));
  it('refuses a photo that is not the Google one', () => assertFails(join({ photoUrl: 'https://example.com/other.jpg' })));
  it('refuses a language the app does not have', () => assertFails(join({ language: 'fr' })));
  it('refuses a made-up date', () => assertFails(join({ joinedAt: Timestamp.fromMillis(0) })));
  it('refuses anything else in the Profile', () => assertFails(join({ admin: true })));
  it('refuses a Profile with something missing', async () => {
    const { language, ...incomplete } = profile();
    await assertFails(setDoc(doc(ana(), 'users/ana'), incomplete));
  });
});

describe('a Profile', () => {
  it('can be read by its owner, even before it exists', async () => {
    await assertSucceeds(getDoc(doc(bia(), 'users/bia')));
    await assertSucceeds(getDoc(doc(ana(), 'users/ana')));
  });
  it('cannot be read by anyone else', async () => {
    await assertFails(getDoc(doc(ana(), 'users/bia')));
    await assertFails(getDoc(doc(stranger(), 'users/bia')));
    await assertFails(getDocs(collection(ana(), 'users')));
  });
  it('lets its owner change the language, and only that', async () => {
    await assertSucceeds(updateDoc(doc(bia(), 'users/bia'), { language: 'en-US' }));
    await assertFails(updateDoc(doc(bia(), 'users/bia'), { language: 'fr' }));
    await assertFails(updateDoc(doc(bia(), 'users/bia'), { approval: 'approved' }));
    await assertFails(updateDoc(doc(bia(), 'users/bia'), { language: 'en-US', approval: 'approved' }));
  });
  it('cannot be changed by anyone else', () => assertFails(updateDoc(doc(ana(), 'users/bia'), { language: 'en-US' })));
});

describe('everything else', () => {
  it('is closed', async () => {
    await assertFails(getDoc(doc(ana(), 'ballots/ana')));
    await assertFails(setDoc(doc(ana(), 'ballots/ana'), { any: 'thing' }));
  });
});
