import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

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
    for (const [id, changes] of Object.entries(DECIDED)) {
      await setDoc(doc(admin.firestore(), `users/${id}`), { ...profile(), displayName: id, email: `${id}@example.com`, ...changes });
      if (changes.approval === 'approved') await setDoc(doc(admin.firestore(), `cards/${id}`), { displayName: id, photoUrl: null });
    }
  });
});
afterAll(() => database.cleanup());

const stranger = () => database.unauthenticatedContext().firestore();
const ana = () => database.authenticatedContext('ana', { picture: PHOTO }).firestore();
const bia = () => database.authenticatedContext('bia', { picture: PHOTO }).firestore();
/** People the Admin has decided about. Bia is a Pending User, and Ana signed in and did not join. */
const DECIDED = {
  caio: { approval: 'approved' },
  duda: { approval: 'blocked' },
  scorekeeper: { approval: 'approved', role: 'scorekeeper' },
  admin: { approval: 'approved', role: 'admin' },
};
const as = (id: keyof typeof DECIDED) => database.authenticatedContext(id, { picture: PHOTO }).firestore();
const [caio, duda, scorekeeper, admin] = [() => as('caio'), () => as('duda'), () => as('scorekeeper'), () => as('admin')];
const everyone: [string, () => ReturnType<typeof ana>][] = [
  ['someone who did not join', ana],
  ['a Pending User', bia],
  ['an Approved User', caio],
  ['a Blocked User', duda],
  ['a Scorekeeper', scorekeeper],
  ['the Admin', admin],
];
const inMinutes = (minutes: number) => Timestamp.fromMillis(Date.now() + minutes * 60_000);
const noPhoto = () => database.authenticatedContext('ana').firestore();
const profile = () => ({
  displayName: 'Ana',
  photoUrl: PHOTO as string | null,
  language: 'pt-BR',
  approval: 'pending',
  joinedAt: serverTimestamp() as unknown,
});

describe('an Edition', () => {
  it.each(everyone)('can be read by %s', async (_, person) => {
    await assertSucceeds(getDoc(doc(person(), 'editions/2027')));
  });
  it('cannot be read without signing in', () => assertFails(getDoc(doc(stranger(), 'editions/2027'))));
  it('cannot be changed from the app', async () => {
    await assertFails(setDoc(doc(ana(), 'editions/2027'), { ceremonyAt: Timestamp.now() }));
    await assertFails(deleteDoc(doc(ana(), 'editions/2027')));
  });
  it('has a switch for live updates that only the Admin can change', async () => {
    await assertSucceeds(updateDoc(doc(admin(), 'editions/2027'), { liveUpdates: false }));
    await assertSucceeds(updateDoc(doc(admin(), 'editions/2027'), { liveUpdates: true }));
    await assertFails(updateDoc(doc(admin(), 'editions/2027'), { liveUpdates: 'on' }));
    await assertFails(updateDoc(doc(admin(), 'editions/2027'), { liveUpdates: deleteField() }));
    for (const person of [stranger, ana, bia, caio, duda, scorekeeper]) await assertFails(updateDoc(doc(person(), 'editions/2027'), { liveUpdates: false }));
  });
  // Only the server adds a Winner, because it also checks it and counts the points.
  it('does not take a Winner from any phone, or a new Edition', async () => {
    const announcements = [{ category: 'sound', winners: ['sound-f1'], at: Timestamp.now() }];
    for (const person of [caio, scorekeeper, admin]) {
      await assertFails(updateDoc(doc(person(), 'editions/2027'), { announcements }));
      await assertFails(updateDoc(doc(person(), 'editions/2027'), { announcements, liveUpdates: true }));
      await assertFails(setDoc(doc(person(), 'editions/2031'), { liveUpdates: true }));
    }
  });
});

describe('the Leaderboards', () => {
  const [EVERYONE, FAMILY] = ['editions/2027/leaderboards/everyone', 'editions/2027/leaderboards/family'];
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (owner) => {
      await setDoc(doc(owner.firestore(), EVERYONE), { players: 2, latest: null, rows: [] });
      await setDoc(doc(owner.firestore(), FAMILY), { latest: null, rows: [], noPredictions: [] });
      await setDoc(doc(owner.firestore(), 'groups/family'), { name: 'Family', members: ['caio', 'duda'] });
      for (const id of ['caio', 'duda']) await setDoc(doc(owner.firestore(), `editions/2027/places/${id}`), { person: id, place: 1 });
      await setDoc(doc(owner.firestore(), 'editions/2027/counts/latest'), { started: 1 });
    }),
  );

  it('of everyone can be read by Approved Users, and nobody else', async () => {
    for (const person of [caio, scorekeeper, admin]) await assertSucceeds(getDoc(doc(person(), EVERYONE)));
    for (const person of [stranger, ana, bia, duda]) await assertFails(getDoc(doc(person(), EVERYONE)));
  });
  it('of a Group can be read by who is in it and the Admin, and nobody else', async () => {
    for (const person of [caio, admin]) await assertSucceeds(getDoc(doc(person(), FAMILY)));
    // Duda is blocked, and was not taken out of the Group yet.
    for (const person of [stranger, ana, bia, duda, scorekeeper]) await assertFails(getDoc(doc(person(), FAMILY)));
    await assertFails(getDoc(doc(caio(), 'editions/2027/leaderboards/no-such-group')));
  });
  it('have a place of their own for each person, that nobody else can read', async () => {
    await assertSucceeds(getDoc(doc(caio(), 'editions/2027/places/caio')));
    await assertSucceeds(getDoc(doc(scorekeeper(), 'editions/2027/places/scorekeeper')));
    for (const person of [stranger, ana, bia, duda, scorekeeper, admin]) await assertFails(getDoc(doc(person(), 'editions/2027/places/caio')));
    await assertFails(getDoc(doc(duda(), 'editions/2027/places/duda')));
  });
  it('cannot be listed, or changed from the app', async () => {
    for (const person of [caio, scorekeeper, admin]) {
      await assertFails(getDocs(collection(person(), 'editions/2027/leaderboards')));
      await assertFails(getDocs(collection(person(), 'editions/2027/places')));
      await assertFails(setDoc(doc(person(), EVERYONE), { players: 0 }));
      await assertFails(setDoc(doc(person(), 'editions/2027/places/caio'), { person: 'caio', place: 1 }));
      await assertFails(setDoc(doc(person(), 'editions/2027/counts/latest'), { started: 0 }));
    }
  });
});

describe('the Nominee list', () => {
  beforeEach(() => database.withSecurityRulesDisabled((admin) => setDoc(doc(admin.firestore(), 'nominees/2026'), { categories: [], films: [] })));

  it.each(everyone)('can be read by %s, even before it is loaded', async (_, person) => {
    await assertSucceeds(getDoc(doc(person(), 'nominees/2026')));
    await assertSucceeds(getDoc(doc(person(), 'nominees/2027')));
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
  const picks = (changes: object = {}) => ({ predictions: { sound: 'sound-f1' }, savedAt: serverTimestamp(), ...changes });
  const save = (person: ReturnType<typeof ana>, path: string, changes?: object) => setDoc(doc(person, path), picks(changes), { merge: true });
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
  it('cannot be changed by anyone else, not even the Admin', async () => {
    for (const person of [stranger, ana, caio, duda, scorekeeper, admin]) await assertFails(save(person(), 'editions/2026/ballots/bia'));
  });
  it('is still there for a Blocked User, and nobody else', async () => {
    await assertSucceeds(save(duda(), 'editions/2026/ballots/duda'));
    await assertSucceeds(getDoc(doc(duda(), 'editions/2026/ballots/duda')));
    await assertFails(getDoc(doc(caio(), 'editions/2026/ballots/duda')));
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

describe('the Ballot of someone else', () => {
  const saved = { predictions: { sound: 'sound-f1' }, favorites: {} };
  const of = (owner: string, edition: string) => `editions/${edition}/ballots/${owner}`;
  /** The Lock is five minutes before the Ceremony. */
  const [MINUTE_BEFORE, MINUTE_AFTER] = ['2026', '2025'];
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (owner) => {
      await setDoc(doc(owner.firestore(), 'editions', MINUTE_BEFORE), { ceremonyAt: inMinutes(6) });
      await setDoc(doc(owner.firestore(), 'editions', MINUTE_AFTER), { ceremonyAt: inMinutes(4) });
      await setDoc(doc(owner.firestore(), 'editions/2024'), { liveUpdates: false });
      await setDoc(doc(owner.firestore(), 'cards/erika'), { displayName: 'Erika', photoUrl: null });
      for (const edition of [MINUTE_BEFORE, MINUTE_AFTER, '2024', '2023'])
        for (const person of ['erika', 'bia', 'duda']) await setDoc(doc(owner.firestore(), of(person, edition)), saved);
    }),
  );
  const can = (person: () => ReturnType<typeof ana>, path: string, isAllowed: boolean) => (isAllowed ? assertSucceeds : assertFails)(getDoc(doc(person(), path)));

  it.each([
    ['someone who did not sign in', stranger, { before: false, after: false }],
    ['someone who did not join', ana, { before: false, after: false }],
    ['a Pending User', bia, { before: false, after: false }],
    ['a Blocked User', duda, { before: false, after: false }],
    ['an Approved User', caio, { before: false, after: true }],
    ['a Scorekeeper', scorekeeper, { before: false, after: true }],
    ['the Admin', admin, { before: true, after: true }],
  ])('a minute before and a minute after the Lock, for %s', async (_, person, { before, after }) => {
    await can(person, of('erika', MINUTE_BEFORE), before);
    await can(person, of('erika', MINUTE_AFTER), after);
  });
  it.each([
    ['a Pending User', 'bia', [stranger, ana, caio, duda, scorekeeper]],
    ['a Blocked User', 'duda', [stranger, ana, bia, caio, scorekeeper]],
  ])('of %s is only for the Admin, before and after the Lock', async (_, owner, others) => {
    for (const edition of [MINUTE_BEFORE, MINUTE_AFTER]) {
      for (const person of others) await can(person, of(owner, edition), false);
      await can(admin, of(owner, edition), true);
    }
  });
  it('closes at once when either of the two is blocked, with the same sign-in', async () => {
    const phone = caio();
    const block = (id: string) => database.withSecurityRulesDisabled((owner) => deleteDoc(doc(owner.firestore(), 'cards', id)));
    await assertSucceeds(getDoc(doc(phone, of('scorekeeper', MINUTE_AFTER))));
    await block('scorekeeper');
    await assertFails(getDoc(doc(phone, of('scorekeeper', MINUTE_AFTER))));
    await assertSucceeds(getDoc(doc(phone, of('erika', MINUTE_AFTER))));
    await block('caio');
    await assertFails(getDoc(doc(phone, of('erika', MINUTE_AFTER))));
  });
  it('is only for the Admin while the Ceremony has no date, or there is no such Edition', async () => {
    for (const edition of ['2024', '2023']) {
      await can(caio, of('erika', edition), false);
      await can(admin, of('erika', edition), true);
    }
  });
  it('is never read together with the others', async () => {
    for (const person of [caio, admin]) await assertFails(getDocs(collection(person(), `editions/${MINUTE_AFTER}/ballots`)));
  });
});

describe('how many people picked each Nominee', () => {
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (owner) => {
      const now = Date.now();
      const inMinutes = (minutes: number) => Timestamp.fromMillis(now + minutes * 60_000);
      await setDoc(doc(owner.firestore(), 'editions/2026'), { ceremonyAt: inMinutes(6) });
      await setDoc(doc(owner.firestore(), 'editions/2025'), { ceremonyAt: inMinutes(4) });
      await setDoc(doc(owner.firestore(), 'editions/2024'), { liveUpdates: false });
      const totals = { people: 1, predictions: {}, favorites: {} };
      await setDoc(doc(owner.firestore(), 'totals/2026'), { ...totals, lock: inMinutes(1) });
      await setDoc(doc(owner.firestore(), 'totals/2025'), { ...totals, lock: inMinutes(-1) });
      for (const edition of ['2024', '2023']) await setDoc(doc(owner.firestore(), 'totals', edition), { ...totals, lock: inMinutes(-1) });
    }),
  );

  it('can be read by Approved Users a minute after the Lock, even before the server counted', async () => {
    for (const person of [caio, scorekeeper, admin]) await assertSucceeds(getDoc(doc(person(), 'totals/2025')));
    await assertSucceeds(getDoc(doc(caio(), 'totals/2027')));
  });
  it('cannot be read when it was counted for another Lock, because the Ceremony moved', async () => {
    await database.withSecurityRulesDisabled((owner) => updateDoc(doc(owner.firestore(), 'totals/2025'), { lock: inMinutes(-60) }));
    await assertFails(getDoc(doc(caio(), 'totals/2025')));
  });
  it('cannot be read while the Ceremony has no date, or there is no such Edition', async () => {
    for (const edition of ['2024', '2023']) await assertFails(getDoc(doc(caio(), 'totals', edition)));
  });
  it('cannot be read by anyone a minute before the Lock, not even the Admin', async () => {
    for (const person of [stranger, ana, bia, caio, duda, scorekeeper, admin]) await assertFails(getDoc(doc(person(), 'totals/2026')));
  });
  it('cannot be read by anyone who is not approved', async () => {
    for (const person of [stranger, ana, bia, duda]) await assertFails(getDoc(doc(person(), 'totals/2025')));
  });
  it('cannot be changed from the app', async () => {
    for (const person of [caio, admin]) {
      await assertFails(setDoc(doc(person(), 'totals/2025'), { people: 100 }));
      await assertFails(deleteDoc(doc(person(), 'totals/2025')));
    }
  });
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
    for (const person of [ana(), stranger(), caio(), duda(), scorekeeper(), admin()]) {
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

describe('how many Categories are filled in', () => {
  const BIA = 'editions/2026/progress/bia';
  const save = (person: ReturnType<typeof ana>, path: string, data: object = { filled: 12 }) => setDoc(doc(person, path), data);
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (owner) => {
      await setDoc(doc(owner.firestore(), 'editions/2026'), { ceremonyAt: Timestamp.fromMillis(Date.now() + 60 * 60_000) });
      await setDoc(doc(owner.firestore(), 'editions/2025'), { ceremonyAt: Timestamp.fromMillis(Date.now() + 4 * 60_000) });
      await setDoc(doc(owner.firestore(), 'editions/2025/progress/bia'), { filled: 7 });
    }),
  );

  it('is saved and read by the owner of the Ballot, also while blocked', async () => {
    await assertSucceeds(save(bia(), BIA));
    await assertSucceeds(save(bia(), BIA, { filled: 0 }));
    await assertSucceeds(getDoc(doc(bia(), BIA)));
    await assertSucceeds(save(duda(), 'editions/2026/progress/duda'));
  });
  it('can be read by the Admin, even before it exists and after the Lock', async () => {
    await assertSucceeds(getDoc(doc(admin(), BIA)));
    await assertSucceeds(getDoc(doc(admin(), 'editions/2025/progress/bia')));
  });
  it('cannot be read or changed by anyone else', async () => {
    for (const person of [stranger, ana, caio, duda, scorekeeper]) {
      await assertFails(getDoc(doc(person(), 'editions/2025/progress/bia')));
      await assertFails(save(person(), BIA));
    }
    await assertFails(save(admin(), BIA));
  });
  it('needs the person to have joined', () => assertFails(save(ana(), 'editions/2026/progress/ana')));
  it('is closed with the picks', () => assertFails(save(bia(), 'editions/2025/progress/bia')));
  it.each([[{ filled: -1 }], [{ filled: 31 }], [{ filled: 1.5 }], [{ filled: '12' }], [{}], [{ filled: 12, picks: ['sound-f1'] }]])('refuses %j', (data) =>
    assertFails(save(bia(), BIA, data)),
  );
});

/** Phones that did not update yet still join without the server, until the date in the rules. */
const oldWayIsOpen = Date.now() < Date.UTC(2027, 0, 6);

it.skipIf(oldWayIsOpen)('joining without the server is over', () => assertFails(setDoc(doc(ana(), 'users/ana'), profile())));

describe.runIf(oldWayIsOpen)('joining without the server', () => {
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
  it('refuses anything else in the Profile', async () => {
    await assertFails(join({ role: 'admin' }));
    await assertFails(join({ email: 'ana@example.com' }));
  });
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
  it('can be read by the Admin, one by one or everyone who is waiting', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'users/bia')));
    const waiting = await assertSucceeds(getDocs(query(collection(admin(), 'users'), where('approval', '==', 'pending'))));
    expect(waiting.docs.map(({ id }) => id)).toEqual(['bia']);
  });
  it('cannot be read by anyone else', async () => {
    for (const person of [stranger, ana, caio, duda, scorekeeper]) {
      await assertFails(getDoc(doc(person(), 'users/bia')));
      await assertFails(getDocs(query(collection(person(), 'users'), where('approval', '==', 'pending'))));
    }
  });
  it('lets its owner change the language, and only that', async () => {
    await assertSucceeds(updateDoc(doc(bia(), 'users/bia'), { language: 'en-US' }));
    await assertFails(updateDoc(doc(bia(), 'users/bia'), { language: 'fr' }));
    for (const changes of [
      { approval: 'approved' },
      { role: 'admin' },
      { email: 'other@example.com' },
      { approvedAt: Timestamp.now() },
      { invites: [{ token: 'made-up', groupName: 'Família' }] },
    ]) {
      await assertFails(updateDoc(doc(bia(), 'users/bia'), changes));
      await assertFails(updateDoc(doc(bia(), 'users/bia'), { language: 'en-US', ...changes }));
    }
  });
  it('does not let a Blocked User back in, or an Approved User up', async () => {
    await assertFails(updateDoc(doc(duda(), 'users/duda'), { approval: 'approved' }));
    await assertFails(updateDoc(doc(caio(), 'users/caio'), { role: 'scorekeeper' }));
    await assertFails(updateDoc(doc(scorekeeper(), 'users/scorekeeper'), { role: 'admin' }));
  });
  // The server also makes the card and changes everything else, so the Admin's phone asks it.
  it('cannot be changed by anyone else, not even the Admin', async () => {
    for (const person of [ana, caio, scorekeeper, admin]) {
      await assertFails(updateDoc(doc(person(), 'users/bia'), { language: 'en-US' }));
      await assertFails(updateDoc(doc(person(), 'users/bia'), { approval: 'approved' }));
    }
  });
  it('cannot be erased from the app', async () => {
    await assertFails(deleteDoc(doc(bia(), 'users/bia')));
    await assertFails(deleteDoc(doc(admin(), 'users/bia')));
  });
});

describe('a public card', () => {
  it('can be read by Approved Users', async () => {
    for (const person of [caio, scorekeeper, admin]) await assertSucceeds(getDoc(doc(person(), 'cards/caio')));
  });
  it('is on the list of everyone, which has only Approved Users', async () => {
    const everyone = await assertSucceeds(getDocs(collection(caio(), 'cards')));
    expect(everyone.docs.map(({ id }) => id)).toEqual(['admin', 'caio', 'scorekeeper']);
  });
  it('cannot be read by anyone who is not approved', async () => {
    for (const person of [stranger, ana, bia, duda]) {
      await assertFails(getDoc(doc(person(), 'cards/caio')));
      await assertFails(getDocs(collection(person(), 'cards')));
    }
  });
  it('stops working at once for someone who is blocked, with the same sign-in', async () => {
    const phone = caio();
    await assertSucceeds(getDoc(doc(phone, 'cards/admin')));
    await database.withSecurityRulesDisabled((owner) => deleteDoc(doc(owner.firestore(), 'cards/caio')));
    await assertFails(getDoc(doc(phone, 'cards/scorekeeper')));
  });
  it('cannot be made, changed or erased from the app', async () => {
    await assertFails(setDoc(doc(bia(), 'cards/bia'), { displayName: 'Bia', photoUrl: null }));
    await assertFails(setDoc(doc(duda(), 'cards/duda'), { displayName: 'Duda', photoUrl: null }));
    await assertFails(updateDoc(doc(caio(), 'cards/caio'), { displayName: 'Admin' }));
    await assertFails(setDoc(doc(admin(), 'cards/bia'), { displayName: 'Bia', photoUrl: null }));
    await assertFails(deleteDoc(doc(admin(), 'cards/caio')));
  });
});

describe('a Group', () => {
  const mine = (person: ReturnType<typeof ana>, id: string) => getDocs(query(collection(person, 'groups'), where('members', 'array-contains', id)));
  beforeEach(() =>
    database.withSecurityRulesDisabled(async (owner) => {
      await setDoc(doc(owner.firestore(), 'groups/family'), { name: 'Família', members: ['caio', 'scorekeeper'] });
      await setDoc(doc(owner.firestore(), 'groups/work'), { name: 'Trabalho', members: ['scorekeeper'] });
      // They should not be here. Even so, they see nothing.
      await setDoc(doc(owner.firestore(), 'groups/broken'), { name: 'Trabalho', members: ['ana', 'bia', 'duda'] });
      await setDoc(doc(owner.firestore(), 'invites/secret'), { group: 'family' });
    }),
  );

  it('is read by the people in it, who find their own Groups', async () => {
    await assertSucceeds(getDoc(doc(caio(), 'groups/family')));
    expect((await assertSucceeds(mine(caio(), 'caio'))).docs.map(({ id }) => id)).toEqual(['family']);
    expect((await assertSucceeds(mine(scorekeeper(), 'scorekeeper'))).size).toBe(2);
    expect((await assertSucceeds(mine(admin(), 'admin'))).size).toBe(0);
  });
  it('is read by the Admin, one by one or all of them', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'groups/work')));
    expect((await assertSucceeds(getDocs(collection(admin(), 'groups')))).size).toBe(3);
  });
  it('cannot be read by an Approved User who is not in it', async () => {
    await assertFails(getDoc(doc(caio(), 'groups/work')));
    await assertFails(getDoc(doc(caio(), 'groups/made-up')));
    await assertFails(getDocs(collection(caio(), 'groups')));
    await assertFails(mine(caio(), 'scorekeeper'));
  });
  it('cannot be read by anyone who is not approved', async () => {
    await assertFails(getDoc(doc(stranger(), 'groups/family')));
    for (const [id, person] of [
      ['ana', ana],
      ['bia', bia],
      ['duda', duda],
    ] as const) {
      await assertFails(getDoc(doc(person(), 'groups/broken')));
      await assertFails(mine(person(), id));
    }
  });
  it('closes at once for someone who is blocked, with the same sign-in', async () => {
    const phone = caio();
    await assertSucceeds(getDoc(doc(phone, 'groups/family')));
    await database.withSecurityRulesDisabled((owner) => deleteDoc(doc(owner.firestore(), 'cards/caio')));
    await assertFails(getDoc(doc(phone, 'groups/family')));
  });
  it('cannot be made, changed or erased from the app, not even by its Group Owner or the Admin', async () => {
    for (const [id, person] of [
      ['caio', caio],
      ['admin', admin],
    ] as const) {
      await assertFails(setDoc(doc(person(), 'groups/new'), { name: 'Novo', members: [id] }));
      await assertFails(updateDoc(doc(person(), 'groups/family'), { name: 'Outro' }));
      await assertFails(updateDoc(doc(person(), 'groups/family'), { members: ['caio', 'scorekeeper', 'admin'] }));
      await assertFails(deleteDoc(doc(person(), 'groups/family')));
    }
  });
  it('keeps its invite from every phone, because the server tells it to the Group Owner', async () => {
    for (const person of [stranger, ana, bia, caio, duda, scorekeeper, admin]) {
      await assertFails(getDoc(doc(person(), 'invites/secret')));
      await assertFails(getDocs(query(collection(person(), 'invites'), where('group', '==', 'family'))));
      await assertFails(setDoc(doc(person(), 'invites/mine'), { group: 'family' }));
      await assertFails(deleteDoc(doc(person(), 'invites/secret')));
    }
  });
});

describe('everything else', () => {
  it('is closed', async () => {
    await assertFails(getDoc(doc(ana(), 'ballots/ana')));
    await assertFails(setDoc(doc(ana(), 'ballots/ana'), { any: 'thing' }));
  });
});
