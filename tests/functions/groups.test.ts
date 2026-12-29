import { beforeEach, describe, expect, it } from 'vitest';
import * as rules from '../../functions/src/groups/groups.ts';
import type { Group, Groups, Records } from '../../functions/src/groups/groups.ts';
import type { Card, Profile } from '../../functions/src/people/people.ts';

/** The database, in memory. As in the real one, a step reads before it writes, and saves nothing if it fails. */
class FakeGroups implements Groups {
  profiles = new Map<string, Profile>();
  groups = new Map<string, Group>();
  /** The Group of each invite. */
  invites = new Map<string, string>();
  readonly cards = new Map<string, Card>();
  readonly progress = new Map<string, number>();

  async together<T>(work: (records: Records) => Promise<T>): Promise<T> {
    const writes: (() => void)[] = [];
    const read = <V>(value: V): Promise<V> => {
      if (writes.length) throw new Error('Firestore transactions require all reads to be executed before all writes.');
      return Promise.resolve(structuredClone(value));
    };
    const result = await work({
      standing: (id) => read(this.profiles.get(id) ?? null),
      group: (id) => read(this.groups.get(id) ?? null),
      countGroupsOf: async (person) => read((await this.groupsOf(person)).length),
      invitedTo: (token) => read(this.invites.get(token) ?? null),
      inviteOf: (group) => read([...this.invites].find(([, one]) => one === group)?.[0] ?? null),
      remember: (id, invites) => void writes.push(() => this.profiles.set(id, { ...this.profiles.get(id)!, invites })),
      saveGroup: (id, group) => void writes.push(() => this.groups.set(id, group)),
      removeGroup: (id) => void writes.push(() => this.groups.delete(id)),
      saveInvite: (token, group) => void writes.push(() => this.invites.set(token, group)),
      removeInvite: (token) => void writes.push(() => this.invites.delete(token)),
    });
    for (const write of writes) write();
    return result;
  }
  async groupsOf(person: string) {
    return [...this.groups].filter(([, { members }]) => members.includes(person)).map(([id]) => id);
  }
  async cardsOf(ids: string[]) {
    return new Map(ids.flatMap((id) => (this.cards.has(id) ? [[id, this.cards.get(id)!] as const] : [])));
  }
  async filledBy(ids: string[], edition: string) {
    return new Map(ids.flatMap((id) => (this.progress.has(`${edition}/${id}`) ? [[id, this.progress.get(`${edition}/${id}`)!] as const] : [])));
  }

  add(id: string, approval: Profile['approval'] = 'approved', changes: Partial<Profile> = {}) {
    const displayName = id[0]!.toUpperCase() + id.slice(1);
    this.profiles.set(id, { displayName, photoUrl: null, email: `${id}@example.com`, language: 'pt-BR', approval, joinedAt: new Date(0), ...changes });
    if (approval === 'approved') this.cards.set(id, { displayName, photoUrl: null });
  }
}

let database: FakeGroups;
beforeEach(() => {
  database = new FakeGroups();
  for (const id of ['ana', 'bia', 'caio', 'duda']) database.add(id);
  database.add('waiting', 'pending');
  database.add('blocked', 'blocked');
});

/** Ana's Group, with whoever else joined after her, in that order. */
async function family(...others: string[]): Promise<{ group: string; token: string }> {
  const created = await rules.create('ana', 'Família', database);
  if (created.kind !== 'created') throw new Error('No Group');
  const token = await linkOf(created.group, 'ana');
  for (const id of others) await rules.join(id, token, database);
  return { group: created.group, token };
}

/** The link that the Group Owner sees. */
async function linkOf(group: string, owner: string): Promise<string> {
  const { invite } = await rules.open(owner, group, '2026', database);
  if (!invite) throw new Error(`${owner} sees no link`);
  return invite;
}

const people = async (group: string, by = 'ana') => (await rules.open(by, group, '2026', database)).people.map(({ id }) => id);

describe('creating a Group', () => {
  it('makes its creator the Group Owner, alone in it, with a link to send', async () => {
    const { group, token } = await family();
    expect(await rules.open('ana', group, '2026', database)).toEqual({
      name: 'Família',
      people: [{ id: 'ana', displayName: 'Ana', photoUrl: null, filled: 0 }],
      invite: token,
    });
  });

  it.each(['waiting', 'blocked', 'nobody'])('is only for Approved Users, not for someone %s', async (id) => {
    await expect(rules.create(id, 'Família', database)).rejects.toMatchObject({ reason: 'not-approved' });
    expect(database.groups.size).toBe(0);
  });

  it.each([
    ['nothing', ''],
    ['only spaces around it', ' Família'],
    ['41 characters', 'a'.repeat(41)],
    ['something that is not a text', 7],
  ])('refuses a name with %s', async (_, name) => {
    await expect(rules.create('ana', name, database)).rejects.toMatchObject({ reason: 'invalid' });
    expect(database.groups.size).toBe(0);
  });

  // Every Winner makes the Leaderboard of every Group again.
  it('stops at 20 Groups for one person', async () => {
    for (let count = 0; count < 20; count++) expect(await rules.create('ana', `Grupo ${count}`, database)).toMatchObject({ kind: 'created' });
    expect(await rules.create('ana', 'Mais um', database)).toEqual({ kind: 'too-many' });
    expect(database.groups.size).toBe(20);
    expect(await rules.create('bia', 'Mais um', database)).toMatchObject({ kind: 'created' });
  });
});

describe('an invite', () => {
  it('shows an Approved User the Group and its Group Owner, and lets them in when they want', async () => {
    const { group, token } = await family();
    expect(await rules.openInvite('bia', token, database)).toEqual({ kind: 'open', name: 'Família', owner: 'Ana' });
    expect(await people(group)).toEqual(['ana']);
    expect(await rules.join('bia', token, database)).toEqual({ kind: 'joined', group });
    expect(await people(group)).toEqual(['ana', 'bia']);
  });

  it('leads someone who is already in the Group to it, and does not add them twice', async () => {
    const { group, token } = await family('bia');
    expect(await rules.openInvite('bia', token, database)).toEqual({ kind: 'member', name: 'Família', group });
    expect(await rules.join('bia', token, database)).toEqual({ kind: 'joined', group });
    expect(await people(group)).toEqual(['ana', 'bia']);
  });

  it('says that it ended when there is no such invite', async () => {
    expect(await rules.openInvite('bia', 'made-up', database)).toEqual({ kind: 'ended' });
    expect(await rules.join('bia', 'made-up', database)).toEqual({ kind: 'ended' });
  });

  it('lets the 200th person in, and tells the 201st that the Group is full', async () => {
    const { group, token } = await family();
    for (let count = 2; count <= 200; count++) {
      database.add(`p${count}`);
      expect(await rules.join(`p${count}`, token, database)).toEqual({ kind: 'joined', group });
    }
    expect(await rules.openInvite('bia', token, database)).toEqual({ kind: 'full', name: 'Família', owner: 'Ana' });
    expect(await rules.join('bia', token, database)).toEqual({ kind: 'full' });
    expect(await people(group)).toHaveLength(200);
    // Whoever is in it already is not told that it is full.
    expect(await rules.openInvite('p200', token, database)).toMatchObject({ kind: 'member' });
  });

  it('does not take anyone into more than 20 Groups', async () => {
    const { group, token } = await family();
    for (let count = 0; count < 20; count++) await rules.create('bia', `Grupo ${count}`, database);
    expect(await rules.join('bia', token, database)).toEqual({ kind: 'too-many' });
    expect(await people(group)).toEqual(['ana']);
  });

  // They see nothing from other people.
  it.each(['blocked', 'nobody'])('shows nothing to someone %s, and does not let them in', async (id) => {
    const { group, token } = await family();
    await expect(rules.openInvite(id, token, database)).rejects.toMatchObject({ reason: 'not-approved' });
    await expect(rules.join(id, token, database)).rejects.toMatchObject({ reason: 'not-approved' });
    expect(await people(group)).toEqual(['ana']);
  });
});

describe('opening a Group', () => {
  it('shows its people, the longest in it first, with how full each Ballot is in that Edition', async () => {
    const { group } = await family('bia', 'caio');
    database.progress.set('2026/bia', 18).set('2026/caio', 24).set('2025/ana', 7);
    const { people } = await rules.open('caio', group, '2026', database);
    expect(people.map(({ displayName, filled }) => [displayName, filled])).toEqual([
      ['Ana', 0],
      ['Bia', 18],
      ['Caio', 24],
    ]);
  });

  it('is the same Group in the next Edition, with new Ballots', async () => {
    const { group } = await family('bia');
    database.progress.set('2026/bia', 24);
    expect(await rules.open('bia', group, '2027', database)).toMatchObject({ name: 'Família', people: [{ id: 'ana' }, { id: 'bia', filled: 0 }] });
  });

  it('shows the link to nobody but the Group Owner, not even the Admin', async () => {
    const { group, token } = await family('bia');
    database.add('admin', 'approved', { role: 'admin' });
    expect((await rules.open('ana', group, '2026', database)).invite).toBe(token);
    expect((await rules.open('bia', group, '2026', database)).invite).toBeNull();
    expect((await rules.open('admin', group, '2026', database)).invite).toBeNull();
  });

  it('is only for its people and the Admin, and does not say whether there is such a Group', async () => {
    const { group } = await family('bia');
    await expect(rules.open('caio', group, '2026', database)).rejects.toMatchObject({ reason: 'not-found' });
    await expect(rules.open('caio', 'made-up', '2026', database)).rejects.toMatchObject({ reason: 'not-found' });
    await expect(rules.open('waiting', group, '2026', database)).rejects.toMatchObject({ reason: 'not-approved' });
  });

  // Blocking takes the card away first. Leaving the Groups comes after, and could fail.
  it('leaves out someone whose blocking stopped halfway, and shuts them out', async () => {
    const { group } = await family('bia');
    database.cards.delete('bia');
    database.profiles.get('bia')!.approval = 'blocked';
    expect(await people(group)).toEqual(['ana']);
    await expect(rules.open('bia', group, '2026', database)).rejects.toMatchObject({ reason: 'not-approved' });
  });
});

describe('the Group Owner', () => {
  it('changes the name', async () => {
    const { group } = await family('bia');
    await rules.rename('ana', group, 'Família Souza', database);
    expect((await rules.open('bia', group, '2026', database)).name).toBe('Família Souza');
    await expect(rules.rename('ana', group, '', database)).rejects.toMatchObject({ reason: 'invalid' });
  });

  it('replaces the link, and the old one stops at once', async () => {
    const { group, token } = await family('bia');
    const now = await rules.replaceInvite('ana', group, database);
    expect(now).not.toBe(token);
    expect(await linkOf(group, 'ana')).toBe(now);
    expect(await rules.openInvite('caio', token, database)).toEqual({ kind: 'ended' });
    expect(await rules.join('caio', token, database)).toEqual({ kind: 'ended' });
    expect(await rules.join('caio', now, database)).toEqual({ kind: 'joined', group });
    expect(await people(group)).toEqual(['ana', 'bia', 'caio']);
  });

  it('takes someone out', async () => {
    const { group } = await family('bia', 'caio');
    await rules.remove('ana', group, 'bia', database);
    expect(await people(group)).toEqual(['ana', 'caio']);
    await expect(rules.open('bia', group, '2026', database)).rejects.toMatchObject({ reason: 'not-found' });
  });

  it('can take someone out twice, from an old list', async () => {
    const { group } = await family('bia');
    await rules.remove('ana', group, 'bia', database);
    await rules.remove('ana', group, 'bia', database);
    expect(await people(group)).toEqual(['ana']);
  });

  it('is the only one who can do any of it, not even the Admin', async () => {
    const { group, token } = await family('bia', 'caio');
    database.add('admin', 'approved', { role: 'admin' });
    for (const id of ['bia', 'duda', 'admin']) {
      await expect(rules.rename(id, group, 'Outro', database)).rejects.toMatchObject({ reason: 'not-owner' });
      await expect(rules.replaceInvite(id, group, database)).rejects.toMatchObject({ reason: 'not-owner' });
      await expect(rules.remove(id, group, 'caio', database)).rejects.toMatchObject({ reason: 'not-owner' });
    }
    expect(await rules.open('ana', group, '2026', database)).toMatchObject({ name: 'Família', invite: token });
    expect(await people(group)).toEqual(['ana', 'bia', 'caio']);
  });
});

/** The three ways out of a Group. Blocking and erasing an account both use leaveAll. */
describe.each([
  ['leaving', (id: string, group: string) => rules.leave(id, group, database)],
  ['being blocked or erasing the account', (id: string) => rules.leaveAll(id, database)],
])('%s', (_, goAway) => {
  it('takes only that person out, and the link goes on working', async () => {
    const { group, token } = await family('bia', 'caio');
    await goAway('bia', group);
    expect(await people(group)).toEqual(['ana', 'caio']);
    expect(await linkOf(group, 'ana')).toBe(token);
  });

  it('passes the Group on to whoever has been in it the longest, with a new link', async () => {
    const { group, token } = await family('caio', 'bia');
    await goAway('ana', group);
    expect(await people(group, 'bia')).toEqual(['caio', 'bia']);
    expect(await linkOf(group, 'caio')).not.toBe(token);
    expect(await rules.openInvite('duda', token, database)).toEqual({ kind: 'ended' });
    await rules.rename('caio', group, 'Do Caio', database);
    expect((await rules.open('bia', group, '2026', database)).name).toBe('Do Caio');
  });

  it('counts the time from when they last came in', async () => {
    const { group, token } = await family('bia', 'caio');
    await goAway('bia', group);
    await rules.join('bia', token, database);
    await goAway('ana', group);
    expect(await people(group, 'bia')).toEqual(['caio', 'bia']);
  });

  it('erases a Group that nobody else is in, and its link', async () => {
    const { group, token } = await family();
    await goAway('ana', group);
    expect(database.groups.size).toBe(0);
    expect(database.invites.size).toBe(0);
    expect(await rules.openInvite('bia', token, database)).toEqual({ kind: 'ended' });
  });

  it('can be repeated', async () => {
    const { group } = await family('bia');
    await goAway('ana', group);
    const link = await linkOf(group, 'bia');
    await goAway('ana', group);
    expect(await linkOf(group, 'bia')).toBe(link);
  });
});

describe('leaving every Group at once', () => {
  it('covers the ones they run and the ones they only joined', async () => {
    const mine = await family('bia');
    const theirs = await rules.create('bia', 'Trabalho', database);
    if (theirs.kind !== 'created') throw new Error('No Group');
    await rules.join('ana', await linkOf(theirs.group, 'bia'), database);
    await rules.leaveAll('ana', database);
    expect(await people(mine.group, 'bia')).toEqual(['bia']);
    expect(await people(theirs.group, 'bia')).toEqual(['bia']);
  });
});

it('does not let the Group Owner leave by taking themself out, because the Group would keep its old link', async () => {
  const { group } = await family('bia');
  await expect(rules.remove('ana', group, 'ana', database)).rejects.toMatchObject({ reason: 'invalid' });
  expect(await people(group)).toEqual(['ana', 'bia']);
});

describe('an invite opened by a Pending User', () => {
  const approve = async (id: string) => {
    database.add(id, 'approved', { invites: database.profiles.get(id)!.invites });
    await rules.enterRemembered(id, database);
  };
  const remembered = (id: string) => database.profiles.get(id)!.invites;

  it('shows only the name of the Group, and does not let them in yet', async () => {
    const { group, token } = await family('bia');
    expect(await rules.openInvite('waiting', token, database)).toEqual({ kind: 'waiting', name: 'Família' });
    await expect(rules.join('waiting', token, database)).rejects.toMatchObject({ reason: 'not-approved' });
    expect(await people(group)).toEqual(['ana', 'bia']);
    // The Admin's list shows it.
    expect(remembered('waiting')).toEqual([{ token, group, groupName: 'Família' }]);
  });

  it('lets them in once they are approved', async () => {
    const { group, token } = await family('bia');
    await rules.openInvite('waiting', token, database);
    await approve('waiting');
    expect(await people(group)).toEqual(['ana', 'bia', 'waiting']);
    expect(remembered('waiting')).toEqual([]);
  });

  it('counts for each Group whose invite they opened, once for each', async () => {
    const [mine, theirs] = [await family(), await rules.create('bia', 'Trabalho', database)];
    if (theirs.kind !== 'created') throw new Error('No Group');
    const work = await linkOf(theirs.group, 'bia');
    for (const token of [mine.token, work, mine.token]) await rules.openInvite('waiting', token, database);
    expect(remembered('waiting')).toHaveLength(2);
    await approve('waiting');
    expect(await people(mine.group)).toEqual(['ana', 'waiting']);
    expect(await people(theirs.group, 'bia')).toEqual(['bia', 'waiting']);
  });

  it('is cancelled when the link was replaced in the meantime, and they are told', async () => {
    const { group, token } = await family();
    await rules.openInvite('waiting', token, database);
    await rules.replaceInvite('ana', group, database);
    await approve('waiting');
    expect(await people(group)).toEqual(['ana']);
    expect(remembered('waiting')).toEqual([{ groupName: 'Família', problem: 'ended' }]);
  });

  // Otherwise the welcome would say that they did not get into a Group they are in.
  it('takes the place of an older one to the same Group', async () => {
    const { group, token } = await family();
    await rules.openInvite('waiting', token, database);
    const now = await rules.replaceInvite('ana', group, database);
    await rules.openInvite('waiting', now, database);
    expect(remembered('waiting')).toEqual([{ token: now, group, groupName: 'Família' }]);
    await approve('waiting');
    expect(await people(group)).toEqual(['ana', 'waiting']);
    expect(remembered('waiting')).toEqual([]);
  });

  it('does not take them past 200 people, and they are told', async () => {
    const { group, token } = await family();
    await rules.openInvite('waiting', token, database);
    for (let count = 2; count <= 200; count++) {
      database.add(`p${count}`);
      await rules.join(`p${count}`, token, database);
    }
    await approve('waiting');
    expect(await people(group)).toHaveLength(200);
    expect(remembered('waiting')).toEqual([{ groupName: 'Família', problem: 'full' }]);
  });

  // The Admin can press "Approve" again when it stopped halfway.
  it('can be repeated, and keeps what they were told', async () => {
    const [mine, full] = [await family(), await rules.create('bia', 'Trabalho', database)];
    if (full.kind !== 'created') throw new Error('No Group');
    for (const token of [mine.token, await linkOf(full.group, 'bia')]) await rules.openInvite('waiting', token, database);
    await rules.replaceInvite('bia', full.group, database);
    await approve('waiting');
    await approve('waiting');
    expect(await people(mine.group)).toEqual(['ana', 'waiting']);
    expect(remembered('waiting')).toEqual([{ groupName: 'Trabalho', problem: 'ended' }]);
  });

  it('is only remembered while it works', async () => {
    expect(await rules.openInvite('waiting', 'made-up', database)).toEqual({ kind: 'ended' });
    expect(remembered('waiting')).toBeUndefined();
  });

  it('remembers at most 20, the last ones', async () => {
    const tokens: string[] = [];
    for (let count = 0; count < 21; count++) {
      const id = count < 20 ? 'ana' : 'bia';
      const created = await rules.create(id, `Grupo ${count}`, database);
      if (created.kind !== 'created') throw new Error('No Group');
      tokens.push(await linkOf(created.group, id));
      await rules.openInvite('waiting', tokens.at(-1)!, database);
    }
    expect(remembered('waiting')!.map(({ groupName }) => groupName)).toEqual(tokens.slice(1).map((_, index) => `Grupo ${index + 1}`));
  });

  it('lets nobody in who is not approved, whatever they opened', async () => {
    const { group, token } = await family();
    await rules.openInvite('waiting', token, database);
    await rules.enterRemembered('waiting', database);
    database.profiles.get('waiting')!.approval = 'blocked';
    await rules.enterRemembered('waiting', database);
    await rules.enterRemembered('gone', database);
    expect(await people(group)).toEqual(['ana']);
  });
});
