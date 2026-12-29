import { beforeEach, describe, expect, it } from 'vitest';
import {
  approve,
  block,
  join,
  makeAdmin,
  makeScorekeeper,
  removeScorekeeper,
  unblock,
  type Card,
  type People,
  type Profile,
  type Records,
} from '../../functions/src/people/people.ts';

const NOW = new Date('2027-01-10T12:00:00Z');
const EARLIER = new Date('2027-01-02T12:00:00Z');

/** The database, in memory. */
class FakePeople implements People, Records {
  readonly profiles = new Map<string, Profile>();
  readonly cards = new Map<string, Card>();

  together<T>(work: (records: Records) => Promise<T>): Promise<T> {
    return work(this);
  }
  async waiting() {
    return [...this.profiles.values()].filter(({ approval }) => approval === 'pending').length;
  }
  async admins() {
    return [...this.profiles].filter(([, { role }]) => role === 'admin').map(([id]) => id);
  }
  async profile(id: string) {
    return this.profiles.get(id) ?? null;
  }
  createProfile(id: string, profile: Profile) {
    this.profiles.set(id, profile);
  }
  changeProfile(id: string, changes: Partial<Profile>) {
    this.profiles.set(id, { ...this.profiles.get(id)!, ...changes });
  }
  saveCard(id: string, card: Card) {
    this.cards.set(id, card);
  }
  removeCard(id: string) {
    this.cards.delete(id);
  }

  /** What was done to the parts that later tickets add, such as Comments. */
  readonly others: string[] = [];
  broken = false;
  async changeOthers(id: string, blocked: boolean) {
    if (this.broken) throw new Error('Google refused');
    this.others.push(`${id} ${blocked ? 'blocked' : 'back'}`);
  }
  /** Who had a card each time the points were counted. */
  readonly counts: string[][] = [];
  async countAgain() {
    this.counts.push([...this.cards.keys()]);
  }
}

const profile = (changes: Partial<Profile> = {}): Profile => ({
  displayName: 'Bia',
  photoUrl: 'https://example.com/bia.jpg',
  email: 'bia@example.com',
  language: 'pt-BR',
  approval: 'pending',
  joinedAt: EARLIER,
  ...changes,
});

let people: FakePeople;
beforeEach(() => {
  people = new FakePeople();
});

describe('joining', () => {
  const google = { email: 'ana@example.com', photoUrl: 'https://example.com/ana.jpg' };
  const choices = { displayName: 'Ana', language: 'pt-BR' };
  const crowd = (size: number, approval: Profile['approval']) => {
    for (let index = 0; index < size; index++) people.profiles.set(`${approval}-${index}`, profile({ approval }));
  };

  it('makes a Pending User, with the email and photo of the sign-in', async () => {
    await join('ana', choices, google, people, NOW);
    expect(people.profiles.get('ana')).toEqual({ ...choices, ...google, approval: 'pending', joinedAt: NOW });
    expect(people.cards.size).toBe(0);
  });

  // Left by an approval that crossed the erasing of their old account.
  it('takes away a card that was left behind, so that nobody comes back approved', async () => {
    people.cards.set('ana', { displayName: 'Ana', photoUrl: null });
    await join('ana', choices, google, people, NOW);
    expect(people.cards.size).toBe(0);
  });

  it('asks the 51st person waiting to try later, and saves nothing', async () => {
    crowd(49, 'pending');
    await join('ana', choices, google, people, NOW);
    await expect(join('caio', choices, google, people, NOW)).rejects.toMatchObject({ reason: 'full' });
    expect(people.profiles.has('caio')).toBe(false);
  });

  it('only counts who is waiting', async () => {
    crowd(60, 'approved');
    crowd(60, 'blocked');
    await join('ana', choices, google, people, NOW);
    expect(people.profiles.has('ana')).toBe(true);
  });

  // The app before this one joined without the server, and did not save the email.
  it('again only adds the email that is missing', async () => {
    const { email, ...before } = profile({ approval: 'approved', approvedAt: EARLIER });
    people.profiles.set('ana', before as Profile);
    crowd(50, 'pending');
    await join('ana', choices, google, people, NOW);
    expect(people.profiles.get('ana')).toEqual({ ...before, email: google.email });
  });

  it.each([
    ['an empty name', { displayName: '' }],
    ['a name with spaces around it', { displayName: ' Ana' }],
    ['a name of 31 characters', { displayName: 'a'.repeat(31) }],
    ['a name that is not a text', { displayName: 7 }],
    ['a language the app does not have', { language: 'fr' }],
  ])('refuses %s', async (_, changes) => {
    await expect(join('ana', { ...choices, ...changes }, google, people, NOW)).rejects.toMatchObject({ reason: 'invalid' });
    expect(people.profiles.size).toBe(0);
  });
});

describe('approving and blocking', () => {
  const CARD = { displayName: 'Bia', photoUrl: 'https://example.com/bia.jpg' };
  beforeEach(() => {
    people.profiles.set('admin', profile({ approval: 'approved', role: 'admin' }));
    people.profiles.set('bia', profile());
    people.profiles.set('caio', profile({ displayName: 'Caio', photoUrl: null }));
  });

  it('lets several people in at once, each with a card that has only the name and the photo', async () => {
    await approve(['bia', 'caio'], 'admin', people, NOW);
    expect(people.profiles.get('bia')).toEqual(profile({ approval: 'approved', approvedAt: NOW }));
    expect(Object.fromEntries(people.cards)).toEqual({ bia: CARD, caio: { displayName: 'Caio', photoUrl: null } });
  });

  // Someone approved after an Edition is finished stays off its Leaderboards.
  it('keeps the time of the first approval when it is repeated', async () => {
    await approve(['bia'], 'admin', people, EARLIER);
    await approve(['bia'], 'admin', people, NOW);
    expect(people.profiles.get('bia')!.approvedAt).toEqual(EARLIER);
  });

  it('takes the card away on blocking, and brings it back with a new time', async () => {
    await approve(['bia'], 'admin', people, EARLIER);
    await block(['bia'], 'admin', people, EARLIER);
    expect(people.profiles.get('bia')).toMatchObject({ approval: 'blocked', blockedAt: EARLIER });
    expect(people.cards.size).toBe(0);

    await unblock(['bia'], 'admin', people, NOW);
    expect(people.profiles.get('bia')).toMatchObject({ approval: 'approved', approvedAt: NOW });
    expect(people.cards.get('bia')).toEqual(CARD);
    expect(people.others).toEqual(['bia back', 'bia blocked', 'bia back']);
  });

  // The Admin can have an old list open, also on another device.
  it('does not let a Blocked User back in with the others who are waiting', async () => {
    await block(['bia'], 'admin', people, EARLIER);
    await approve(['bia', 'caio'], 'admin', people, NOW);
    expect(people.profiles.get('bia')!.approval).toBe('blocked');
    expect([...people.cards.keys()]).toEqual(['caio']);
    expect(people.others).toEqual(['bia blocked', 'caio back']);
  });

  it('does not approve a Pending User by unblocking', async () => {
    await unblock(['bia'], 'admin', people, NOW);
    expect(people.profiles.get('bia')).toEqual(profile());
    expect(people.cards.size).toBe(0);
  });

  it('turns down someone who was still waiting', async () => {
    await block(['caio'], 'admin', people, NOW);
    expect(people.profiles.get('caio')).toMatchObject({ approval: 'blocked', blockedAt: NOW });
  });

  it('keeps the time of the first block when it is repeated', async () => {
    await block(['bia'], 'admin', people, EARLIER);
    await block(['bia'], 'admin', people, NOW);
    expect(people.profiles.get('bia')!.blockedAt).toEqual(EARLIER);
  });

  it('ends the work of a Scorekeeper who is blocked, also after they are back', async () => {
    people.profiles.set('duda', profile({ approval: 'approved', role: 'scorekeeper' }));
    await block(['duda'], 'admin', people, NOW);
    await unblock(['duda'], 'admin', people, NOW);
    expect(people.profiles.get('duda')!.role).toBeNull();
  });

  // Unblocking does not bring back the invites. They need a new one for each Group.
  it('forgets the invites that were waiting for the approval', async () => {
    people.profiles.set('duda', profile({ invites: [{ token: 'abc', groupName: 'Família' }] }));
    await block(['duda'], 'admin', people, NOW);
    expect(people.profiles.get('duda')!.invites).toEqual([]);
  });

  it('closes the door before the rest, and finishes when it is repeated', async () => {
    await approve(['bia'], 'admin', people, EARLIER);
    people.broken = true;
    await expect(block(['bia'], 'admin', people, NOW)).rejects.toThrow('Google refused');
    expect(people.cards.size).toBe(0);
    people.broken = false;
    await block(['bia'], 'admin', people, NOW);
    expect(people.others.at(-1)).toBe('bia blocked');
  });

  it('skips someone who erased the account in the meantime', async () => {
    await approve(['gone', 'bia'], 'admin', people, NOW);
    expect([...people.cards.keys()]).toEqual(['bia']);
    expect(people.profiles.has('gone')).toBe(false);
  });

  it('never blocks the Admin', async () => {
    await expect(block(['bia', 'admin'], 'admin', people, NOW)).rejects.toMatchObject({ reason: 'invalid' });
    expect(people.profiles.get('admin')!.approval).toBe('approved');
    expect(people.profiles.get('bia')!.approval).toBe('pending');
  });

  it.each([
    ['someone who never joined', null],
    ['a Pending User', {}],
    ['an Approved User', { approval: 'approved' }],
    ['a Blocked User', { approval: 'blocked' }],
    ['a Scorekeeper', { approval: 'approved', role: 'scorekeeper' }],
  ] as [string, Partial<Profile> | null][])('refuses %s', async (_, changes) => {
    if (changes) people.profiles.set('eva', profile(changes));
    for (const act of [approve, unblock, block]) await expect(act(['bia'], 'eva', people, NOW)).rejects.toMatchObject({ reason: 'not-admin' });
    expect(people.profiles.get('bia')).toEqual(profile());
  });
});

describe('counting the points again', () => {
  beforeEach(() => {
    people.profiles.set('admin', profile({ approval: 'approved', role: 'admin' }));
    for (const id of ['bia', 'caio']) people.profiles.set(id, profile());
  });

  // Someone approved after the Lock appears with their full score.
  it('happens once for everyone who was let in, or shut out, together', async () => {
    await approve(['bia', 'caio'], 'admin', people, NOW);
    await block(['bia', 'caio'], 'admin', people, NOW);
    expect(people.counts).toEqual([['bia', 'caio'], []]);
  });

  it('does not happen when nobody changed', async () => {
    await unblock(['bia', 'gone'], 'admin', people, NOW);
    expect(people.counts).toEqual([]);
  });
});

describe('choosing Scorekeepers', () => {
  beforeEach(() => {
    people.profiles.set('admin', profile({ approval: 'approved', role: 'admin' }));
    people.profiles.set('bia', profile({ approval: 'approved' }));
    people.profiles.set('caio', profile({ approval: 'approved' }));
  });
  const roles = () => Object.fromEntries([...people.profiles].map(([id, { role }]) => [id, role ?? null]));

  it('can be more than one, and each can be removed', async () => {
    await makeScorekeeper(['bia', 'caio'], 'admin', people);
    expect(roles()).toEqual({ admin: 'admin', bia: 'scorekeeper', caio: 'scorekeeper' });
    await removeScorekeeper(['bia'], 'admin', people);
    expect(roles()).toEqual({ admin: 'admin', bia: null, caio: 'scorekeeper' });
  });

  it('skips whoever is not an Approved User', async () => {
    people.profiles.set('duda', profile({ approval: 'blocked' }));
    people.profiles.set('eva', profile());
    await makeScorekeeper(['duda', 'eva', 'gone', 'bia'], 'admin', people);
    expect(roles()).toMatchObject({ bia: 'scorekeeper', duda: null, eva: null });
    expect(people.profiles.has('gone')).toBe(false);
  });

  it('never takes the role of the Admin', async () => {
    await makeScorekeeper(['admin'], 'admin', people);
    await removeScorekeeper(['admin'], 'admin', people);
    expect(roles()['admin']).toBe('admin');
  });

  it('is only for the Admin', async () => {
    await makeScorekeeper(['bia'], 'admin', people);
    for (const act of [makeScorekeeper, removeScorekeeper]) await expect(act(['bia'], 'bia', people)).rejects.toMatchObject({ reason: 'not-admin' });
    expect(roles()).toMatchObject({ bia: 'scorekeeper' });
  });
});

describe('making the Admin', () => {
  it('also approves them, because the Admin plays', async () => {
    people.profiles.set('bia', profile());
    await makeAdmin('bia', people, NOW);
    expect(people.profiles.get('bia')).toEqual(profile({ approval: 'approved', approvedAt: NOW, role: 'admin' }));
    expect(people.cards.has('bia')).toBe(true);
    // Such as entering the Groups whose invites they opened.
    expect(people.others).toEqual(['bia back']);
  });

  it('leaves only one Admin, who stays approved', async () => {
    people.profiles.set('ana', profile({ approval: 'approved', approvedAt: EARLIER, role: 'admin' }));
    people.profiles.set('bia', profile({ approval: 'approved', approvedAt: EARLIER }));
    await makeAdmin('bia', people, NOW);
    expect(await people.admins()).toEqual(['bia']);
    expect(people.profiles.get('ana')!.approval).toBe('approved');
    expect(people.profiles.get('bia')!.approvedAt).toEqual(EARLIER);
  });

  it('needs the person to have joined', async () => {
    people.profiles.set('ana', profile({ approval: 'approved', role: 'admin' }));
    await expect(makeAdmin('caio', people, NOW)).rejects.toMatchObject({ reason: 'invalid' });
    expect(await people.admins()).toEqual(['ana']);
  });
});
