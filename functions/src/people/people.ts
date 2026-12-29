import type { RememberedInvite } from '../../../src/app/groups/group.ts';
import { isLanguage } from '../../../src/app/language/language.ts';
import { toDisplayName } from '../../../src/app/session/display-name.ts';

const MOST_WAITING = 50;

/** Private: only the person and the Admin read it. */
export interface Profile {
  displayName: string;
  photoUrl: string | null;
  /** Missing in Profiles made before 2026-12-30, until the person opens the app again. */
  email: string;
  language: string;
  approval: 'pending' | 'approved' | 'blocked';
  joinedAt: Date;
  /** The last time. Whoever is approved after an Edition is finished stays off its Leaderboards. */
  approvedAt?: Date;
  /** The last time. It starts the 30 days until a Blocked User is erased. */
  blockedAt?: Date;
  role?: 'admin' | 'scorekeeper' | null;
  /** The invites to Groups that they opened while waiting. After the approval, only the ones that did not work. */
  invites?: RememberedInvite[];
}

/** What Approved Users see of each other. Whoever has one is an Approved User, also for the access rules. */
export interface Card {
  displayName: string;
  photoUrl: string | null;
}

export interface Records {
  /** How many Pending Users there are. */
  waiting(): Promise<number>;
  admins(): Promise<string[]>;
  profile(id: string): Promise<Profile | null>;
  createProfile(id: string, profile: Profile): void;
  changeProfile(id: string, changes: Partial<Profile>): void;
  saveCard(id: string, card: Card): void;
  removeCard(id: string): void;
}

export interface People {
  /** Everything read and saved in it is one step: it all happens, or nothing does. */
  together<T>(work: (records: Records) => Promise<T>): Promise<T>;
  /** Everything else that blocking changes, or brings back. The list is in blocking.ts. */
  changeOthers(id: string, blocked: boolean): Promise<void>;
  /** Makes the Leaderboards again, in every Edition that has them. */
  countAgain(): Promise<void>;
}

/** An answer, not a failure: trying again changes nothing. */
export class Refused extends Error {
  readonly reason: 'full' | 'invalid' | 'not-admin';
  constructor(reason: Refused['reason']) {
    super(reason);
    this.reason = reason;
  }
}

/** Makes a Pending User. Someone who already joined only gets the email that is missing. */
export async function join(
  id: string,
  { displayName, language }: { displayName: unknown; language: unknown },
  google: { email: string; photoUrl: string | null },
  people: People,
  now: Date,
): Promise<void> {
  if (typeof displayName !== 'string' || toDisplayName(displayName) !== displayName || !isLanguage(language)) throw new Refused('invalid');
  await people.together(async (records) => {
    const profile = await records.profile(id);
    if (profile) {
      if (!profile.email) records.changeProfile(id, { email: google.email });
      return;
    }
    if ((await records.waiting()) >= MOST_WAITING) throw new Refused('full');
    // An approval that crossed the erasing of their old account could have left one.
    records.removeCard(id);
    records.createProfile(id, { displayName, language, ...google, approval: 'pending', joinedAt: now });
  });
}

/** Lets Pending Users in. */
export const approve = (ids: string[], by: string, people: People, now: Date) => letIn('pending', ids, by, people, now);

/** Lets Blocked Users back in. */
export const unblock = (ids: string[], by: string, people: People, now: Date) => letIn('blocked', ids, by, people, now);

/**
 * Skips people who are not where the Admin saw them, because the list on the phone can be old.
 * If it fails halfway, calling it again finishes the work.
 */
async function letIn(from: 'pending' | 'blocked', ids: string[], by: string, people: People, now: Date): Promise<void> {
  await onlyAdmin(by, people);
  let changed = false;
  for (const id of ids) {
    const isIn = await people.together(async (records) => {
      const profile = await records.profile(id);
      if (!profile || ![from, 'approved'].includes(profile.approval)) return false;
      if (profile.approval !== 'approved') records.changeProfile(id, { approval: 'approved', approvedAt: now });
      records.saveCard(id, { displayName: profile.displayName, photoUrl: profile.photoUrl });
      return true;
    });
    if (!isIn) continue;
    await people.changeOthers(id, false);
    changed = true;
  }
  if (changed) await people.countAgain();
}

/**
 * Turns down Pending Users, and shuts out Approved Users. The card goes first, so the person stops
 * seeing others at once, even if the rest fails. Calling it again finishes the work.
 */
export async function block(ids: string[], by: string, people: People, now: Date): Promise<void> {
  await onlyAdmin(by, people);
  if (ids.includes(by)) throw new Refused('invalid');
  let changed = false;
  for (const id of ids) {
    const found = await people.together(async (records) => {
      const profile = await records.profile(id);
      if (!profile) return false;
      if (profile.approval !== 'blocked') records.changeProfile(id, { approval: 'blocked', blockedAt: now, role: null, invites: [] });
      records.removeCard(id);
      return true;
    });
    if (!found) continue;
    await people.changeOthers(id, true);
    changed = true;
  }
  if (changed) await people.countAgain();
}

/** Lets Approved Users enter Winners. Skips everyone else, and the Admin, who already can. */
export const makeScorekeeper = (ids: string[], by: string, people: People) => changeRole(null, 'scorekeeper', ids, by, people);

/** The role is read each time a Winner is entered, so they are refused at once. */
export const removeScorekeeper = (ids: string[], by: string, people: People) => changeRole('scorekeeper', null, ids, by, people);

async function changeRole(from: Profile['role'], to: Profile['role'], ids: string[], by: string, people: People): Promise<void> {
  await onlyAdmin(by, people);
  for (const id of ids) {
    await people.together(async (records) => {
      const profile = await records.profile(id);
      if (profile?.approval === 'approved' && (profile.role ?? null) === from) records.changeProfile(id, { role: to });
    });
  }
}

/** For the owner's own command. There is one Admin, so whoever was it before is not any more. */
export async function makeAdmin(id: string, people: People, now: Date): Promise<void> {
  await people.together(async (records) => {
    const [profile, admins] = [await records.profile(id), await records.admins()];
    if (!profile) throw new Refused('invalid');
    for (const admin of admins) if (admin !== id) records.changeProfile(admin, { role: null });
    records.changeProfile(id, profile.approval === 'approved' ? { role: 'admin' } : { role: 'admin', approval: 'approved', approvedAt: now });
    records.saveCard(id, { displayName: profile.displayName, photoUrl: profile.photoUrl });
  });
  await people.changeOthers(id, false);
}

async function onlyAdmin(id: string, people: People): Promise<void> {
  const profile = await people.together((records) => records.profile(id));
  if (profile?.role !== 'admin') throw new Refused('not-admin');
}
