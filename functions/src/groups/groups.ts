import { randomBytes } from 'node:crypto';
import { toGroupName } from '../../../src/app/groups/group-name.ts';
import type { Card, Profile, RememberedInvite } from '../people/people.ts';

const MOST_PEOPLE = 200;
/** For each person. Every Winner makes the Leaderboard of every Group again. */
const MOST_GROUPS = 20;

/** It has nothing about an Edition, so it is still there in the next one. */
export interface Group {
  name: string;
  /** Their ids, the longest in the Group first. The first one is always the Group Owner. */
  members: string[];
}

/** What the rules of Groups need from a Profile. */
export type Standing = Pick<Profile, 'approval' | 'role' | 'invites'>;

export interface Records {
  /** Null for someone without a Profile. */
  standing(id: string): Promise<Standing | null>;
  group(id: string): Promise<Group | null>;
  countGroupsOf(person: string): Promise<number>;
  /** The Group that an invite leads to. Null when there is no such invite, or not any more. */
  invitedTo(token: string): Promise<string | null>;
  inviteOf(group: string): Promise<string | null>;
  /** In the Profile. */
  remember(id: string, invites: RememberedInvite[]): void;
  saveGroup(id: string, group: Group): void;
  removeGroup(id: string): void;
  saveInvite(token: string, group: string): void;
  removeInvite(token: string): void;
}

export interface Groups {
  /** Everything read and saved in it is one step: it all happens, or nothing does. It reads before it saves. */
  together<T>(work: (records: Records) => Promise<T>): Promise<T>;
  groupsOf(person: string): Promise<string[]>;
  /** Only of who is an Approved User. */
  cardsOf(ids: string[]): Promise<Map<string, Card>>;
  /** How many Categories each person has filled in. Nobody who never picked anything. */
  filledBy(ids: string[], edition: string): Promise<Map<string, number>>;
}

/** The app never asks for these, or asked with something old on the screen. */
export class Refused extends Error {
  readonly reason: 'invalid' | 'not-approved' | 'not-found' | 'not-owner';
  constructor(reason: Refused['reason']) {
    super(reason);
    this.reason = reason;
  }
}

/** Makes a Group with only its Group Owner in it. */
export async function create(by: string, name: unknown, groups: Groups): Promise<{ kind: 'created'; group: string } | { kind: 'too-many' }> {
  const valid = validName(name);
  return groups.together(async (records) => {
    await onlyApproved(by, records);
    if ((await records.countGroupsOf(by)) >= MOST_GROUPS) return { kind: 'too-many' };
    const group = random(10);
    records.saveGroup(group, { name: valid, members: [by] });
    newInvite(group, null, records);
    return { kind: 'created', group };
  });
}

export type Invitation =
  /** There is no such invite, or not any more. */
  | { kind: 'ended' }
  /** A Pending User sees nothing else, because they see nothing about other people. It waits for the approval. */
  | { kind: 'waiting'; name: string }
  /** They are in the Group already. */
  | { kind: 'member'; name: string; group: string }
  | { kind: 'open' | 'full'; name: string; owner: string | null };

/** What an invite shows, before the person decides. For a Pending User, it is also remembered. */
export async function openInvite(by: string, token: string, groups: Groups): Promise<Invitation> {
  const { found, isWaiting } = await groups.together(async (records) => {
    const standing = await records.standing(by);
    const isWaiting = standing?.approval === 'pending';
    if (!isWaiting && standing?.approval !== 'approved') throw new Refused('not-approved');
    const found = await invited(token, records);
    if (found && isWaiting) {
      const others = (standing.invites ?? []).filter((one) => one.token !== token);
      records.remember(by, [...others, { token, groupName: found.name }].slice(-MOST_GROUPS));
    }
    return { found, isWaiting };
  });
  if (!found) return { kind: 'ended' };
  const { id, name, members } = found;
  if (isWaiting) return { kind: 'waiting', name };
  if (members.includes(by)) return { kind: 'member', name, group: id };
  const owner = members[0]!;
  const cards = await groups.cardsOf([owner]);
  return { kind: members.length < MOST_PEOPLE ? 'open' : 'full', name, owner: cards.get(owner)?.displayName ?? null };
}

export async function join(by: string, token: string, groups: Groups): Promise<{ kind: 'joined'; group: string } | { kind: 'ended' | 'full' | 'too-many' }> {
  return groups.together(async (records) => {
    await onlyApproved(by, records);
    const found = await invited(token, records);
    if (!found) return { kind: 'ended' };
    const { id, name, members } = found;
    if (members.includes(by)) return { kind: 'joined', group: id };
    if (members.length >= MOST_PEOPLE) return { kind: 'full' };
    if ((await records.countGroupsOf(by)) >= MOST_GROUPS) return { kind: 'too-many' };
    records.saveGroup(id, { name, members: [...members, by] });
    return { kind: 'joined', group: id };
  });
}

/**
 * For someone who was just approved: takes them into the Group of each invite they opened while they waited. What did
 * not work stays in the Profile, so that the app can tell them. Calling it again finishes the work.
 */
export async function enterRemembered(id: string, groups: Groups): Promise<void> {
  await groups.together(async (records) => {
    const standing = await records.standing(id);
    if (standing?.approval !== 'approved' || !standing.invites?.some(({ token }) => token)) return;

    const entered = new Map<string, Group>();
    const problems: RememberedInvite[] = [];
    for (const { token, groupName, problem } of standing.invites) {
      const found = token ? await invited(token, records) : null;
      if (!found) problems.push({ groupName, problem: problem ?? 'ended' });
      else if (found.members.includes(id)) continue;
      else if (found.members.length >= MOST_PEOPLE) problems.push({ groupName, problem: 'full' });
      else entered.set(found.id, { name: found.name, members: [...found.members, id] });
    }
    for (const [group, changed] of entered) records.saveGroup(group, changed);
    records.remember(id, problems);
  });
}

export interface OpenGroup {
  name: string;
  /** The longest in the Group first, so the Group Owner is the first one. */
  people: { id: string; displayName: string; photoUrl: string | null; filled: number }[];
  /** Only the Group Owner gets it. */
  invite: string | null;
}

/** Who is in a Group, and how full each Ballot is. Never which picks. For its people and the Admin. */
export async function open(by: string, id: string, edition: string, groups: Groups): Promise<OpenGroup> {
  const { group, invite } = await groups.together(async (records) => {
    const { role } = await onlyApproved(by, records);
    const group = await records.group(id);
    if (!group || !(group.members.includes(by) || role === 'admin')) throw new Refused('not-found');
    return { group, invite: isOwner(by, group) ? await records.inviteOf(id) : null };
  });
  const [cards, filled] = await Promise.all([groups.cardsOf(group.members), groups.filledBy(group.members, edition)]);
  const people = group.members.flatMap((person) => {
    const card = cards.get(person);
    return card ? [{ id: person, displayName: card.displayName, photoUrl: card.photoUrl, filled: filled.get(person) ?? 0 }] : [];
  });
  return { name: group.name, people, invite };
}

export async function rename(by: string, id: string, name: unknown, groups: Groups): Promise<void> {
  const valid = validName(name);
  await groups.together(async (records) => {
    const { members } = await owned(by, id, records);
    records.saveGroup(id, { name: valid, members });
  });
}

/** The old link stops at once, also for Pending Users who opened it before. */
export async function replaceInvite(by: string, id: string, groups: Groups): Promise<void> {
  await groups.together(async (records) => {
    await owned(by, id, records);
    newInvite(id, await records.inviteOf(id), records);
  });
}

/** They can come back while they have a link that works. */
export async function remove(by: string, id: string, person: string, groups: Groups): Promise<void> {
  await groups.together(async (records) => {
    const { name, members } = await owned(by, id, records);
    if (person === by) throw new Refused('invalid');
    records.saveGroup(id, { name, members: members.filter((one) => one !== person) });
  });
}

/** The Group passes on when it was the Group Owner's. */
export async function leave(id: string, group: string, groups: Groups): Promise<void> {
  await groups.together(async (records) => {
    const found = await records.group(group);
    if (!found?.members.includes(id)) return;
    const invite = await records.inviteOf(group);
    const members = found.members.filter((one) => one !== id);
    if (members.length) {
      records.saveGroup(group, { name: found.name, members });
      if (isOwner(id, found)) newInvite(group, invite, records);
    } else {
      records.removeGroup(group);
      if (invite) records.removeInvite(invite);
    }
  });
}

/** For whoever is blocked, or erases the account. Calling it again finishes the work. */
export async function leaveAll(id: string, groups: Groups): Promise<void> {
  for (const group of await groups.groupsOf(id)) await leave(id, group, groups);
}

const isOwner = (person: string, { members }: Group) => members[0] === person;

/** The Group, if this person may change it. */
async function owned(by: string, id: string, records: Records): Promise<Group> {
  await onlyApproved(by, records);
  const group = await records.group(id);
  if (!group || !isOwner(by, group)) throw new Refused('not-owner');
  return group;
}

function newInvite(group: string, old: string | null, records: Records): void {
  if (old) records.removeInvite(old);
  records.saveInvite(random(16), group);
}

/** The Group that an invite leads to now. */
async function invited(token: string, records: Records): Promise<(Group & { id: string }) | null> {
  const id = await records.invitedTo(token);
  const group = id && (await records.group(id));
  return group ? { id, ...group } : null;
}

async function onlyApproved(id: string, records: Records): Promise<Standing> {
  const standing = await records.standing(id);
  if (standing?.approval !== 'approved') throw new Refused('not-approved');
  return standing;
}

function validName(name: unknown): string {
  if (typeof name !== 'string' || toGroupName(name) !== name) throw new Refused('invalid');
  return name;
}

const random = (bytes: number) => randomBytes(bytes).toString('hex');
