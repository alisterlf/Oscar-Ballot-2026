import { beforeEach, describe, expect, it } from 'vitest';
import { cleanUp, eraseAccount, eraseRestored, type People } from '../../functions/src/accounts/accounts.ts';

/** Google, in memory. */
class FakePeople implements People {
  readonly data = new Map<string, Date>();
  readonly signInRecords = new Map<string, Date>();
  readonly deleted = new Set<string>();
  readonly cards = new Set<string>();
  broken?: 'data' | 'list' | 'sign-in';

  async eraseData(id: string) {
    this.failIf('data');
    this.data.delete(id);
    this.cards.delete(id);
  }
  async listAsDeleted(id: string) {
    this.failIf('list');
    this.deleted.add(id);
  }
  async eraseSignIn(id: string) {
    this.failIf('sign-in');
    this.signInRecords.delete(id);
  }

  async signIns() {
    return [...this.signInRecords].map(([id, createdAt]) => ({ id, createdAt }));
  }
  async joined() {
    return [...this.data.keys()];
  }
  async withCard() {
    return [...this.cards];
  }
  async joinedAt(id: string) {
    return this.data.get(id) ?? null;
  }
  async hasSignIn(id: string) {
    return this.signInRecords.has(id);
  }

  private failIf(part: FakePeople['broken']) {
    if (this.broken === part) throw new Error(`Google refused: ${part}`);
  }
}

let people: FakePeople;
beforeEach(() => {
  people = new FakePeople();
  people.data.set('ana', new Date()).set('bia', new Date());
  people.signInRecords.set('ana', new Date()).set('bia', new Date());
});

describe('erasing an account', () => {
  it('erases the data and the sign-in record, and lists the id', async () => {
    await eraseAccount('ana', people);
    expect([...people.data.keys()]).toEqual(['bia']);
    expect([...people.signInRecords.keys()]).toEqual(['bia']);
    expect(people.deleted).toEqual(new Set(['ana']));
  });

  it.each(['data', 'list', 'sign-in'] as const)('that fails at the %s says so, and trying again finishes it', async (part) => {
    people.broken = part;
    await expect(eraseAccount('ana', people)).rejects.toThrow('Google refused');
    // Without it, the person could not sign in to try again.
    expect(people.signInRecords.has('ana')).toBe(true);
    // After a restore, everything listed people had before is erased. So nobody goes on the list too early.
    expect(people.deleted.has('ana') && people.data.has('ana')).toBe(false);

    people.broken = undefined;
    await eraseAccount('ana', people);
    expect(people.data.has('ana')).toBe(false);
    expect(people.signInRecords.has('ana')).toBe(false);
    expect(people.deleted.has('ana')).toBe(true);
  });
});

describe('the daily cleanup', () => {
  const now = new Date('2027-01-20T12:00:00Z');

  it('erases people who signed in 7 days ago and did not finish joining', async () => {
    people.signInRecords.set('caio', new Date('2027-01-13T12:00:00Z'));
    people.signInRecords.set('duda', new Date('2027-01-13T12:00:01Z'));
    await cleanUp(people, now);
    expect(people.signInRecords.has('caio')).toBe(false);
    expect(people.signInRecords.has('duda')).toBe(true);
  });

  it('keeps people who joined, however long ago', async () => {
    people.signInRecords.set('ana', new Date('2026-12-29T12:00:00Z'));
    await cleanUp(people, now);
    expect(people.signInRecords.has('ana')).toBe(true);
    expect(people.data.has('ana')).toBe(true);
  });

  // A phone that was already signed in can still save things for up to an hour after the account is erased.
  it('erases data left without a sign-in record', async () => {
    people.signInRecords.delete('ana');
    await cleanUp(people, now);
    expect([...people.data.keys()]).toEqual(['bia']);
    expect(people.deleted).toEqual(new Set(['ana']));
  });

  // An approval can arrive while the account is being erased.
  it('erases a public card left without a Profile, with or without a sign-in record', async () => {
    people.signInRecords.set('caio', new Date('2027-01-01T12:00:00Z'));
    people.cards.add('ana').add('caio').add('duda');
    await cleanUp(people, now);
    expect([...people.cards]).toEqual(['ana']);
    expect(people.deleted).toEqual(new Set(['caio', 'duda']));
  });

  it('keeps someone who signs in and joins while it runs', async () => {
    const joined = people.joined.bind(people);
    people.joined = async () => {
      people.signInRecords.set('duda', now);
      people.data.set('duda', now);
      return joined();
    };
    const signIns = people.signIns.bind(people);
    people.signIns = async () => (await signIns()).filter(({ id }) => id !== 'duda');
    await cleanUp(people, now);
    expect(people.data.has('duda')).toBe(true);
    expect(people.signInRecords.has('duda')).toBe(true);
  });

  it('keeps someone who joins on the last day, while it runs', async () => {
    people.signInRecords.set('caio', new Date('2027-01-01T12:00:00Z'));
    const signIns = people.signIns.bind(people);
    people.signIns = async () => {
      const found = await signIns();
      people.data.set('caio', now);
      return found;
    };
    await cleanUp(people, now);
    expect(people.signInRecords.has('caio')).toBe(true);
    expect(people.data.has('caio')).toBe(true);
  });

  it('goes on to the next person when one fails, and says so at the end', async () => {
    const longAgo = new Date('2027-01-01T12:00:00Z');
    people.signInRecords.set('caio', longAgo).set('duda', longAgo);
    const eraseSignIn = people.eraseSignIn.bind(people);
    people.eraseSignIn = async (id) => {
      if (id === 'caio') throw new Error('Google refused');
      await eraseSignIn(id);
    };
    await expect(cleanUp(people, now)).rejects.toThrow('1 of 2');
    expect(people.signInRecords.has('duda')).toBe(false);
  });

  it('says how many people it erased', async () => {
    people.signInRecords.set('caio', new Date('2027-01-01T12:00:00Z'));
    people.data.set('enzo', now);
    expect(await cleanUp(people, now)).toEqual({ neverJoined: 1, leftBehind: 1 });
  });
});

describe('after a copy is restored', () => {
  const copied = new Date('2027-01-18T23:30:00Z');
  const left = new Date('2027-01-19T10:00:00Z');

  it('erases again what listed people had before they left', async () => {
    people.data.set('ana', new Date('2026-12-29T12:00:00Z'));
    await eraseRestored([{ id: 'ana', at: left }], people);
    expect([...people.data.keys()]).toEqual(['bia']);
  });

  // Only possible when erasing failed at the sign-in record and the person joined again instead of trying again.
  it('keeps someone who joined again after being listed', async () => {
    people.data.set('ana', new Date('2027-01-19T10:05:00Z'));
    await eraseRestored([{ id: 'ana', at: left }], people);
    expect(people.data.has('ana')).toBe(true);
  });

  it('says how many people it erased, even when nothing of them came back', async () => {
    people.data.set('ana', copied);
    expect(
      await eraseRestored(
        [
          { id: 'ana', at: left },
          { id: 'caio', at: left },
        ],
        people,
      ),
    ).toBe(2);
  });
});
