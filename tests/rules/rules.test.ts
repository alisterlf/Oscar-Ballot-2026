import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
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
