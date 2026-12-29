export const GROUP_NAME_MAX = 40;
export const GROUP_MOST_PEOPLE = 200;

/** The name as it will be saved, or null when it cannot be used. */
export function toGroupName(typed: string): string | null {
  const name = typed.trim().replace(/\s+/g, ' ');
  return name && name.length <= GROUP_NAME_MAX ? name : null;
}

/** One of the person's own Groups, in their list. */
export interface MyGroup {
  id: string;
  name: string;
  people: number;
  /** Whether this person is the Group Owner. */
  isOwner: boolean;
}

// What the server answers. It uses these too.

export interface Member {
  id: string;
  displayName: string;
  photoUrl: string | null;
  /** How many Categories have both picks. Never which ones. */
  filled: number;
}

export interface OpenGroup {
  name: string;
  /** The longest in the Group first, so the Group Owner is the first one. */
  people: Member[];
  /** What comes after /invite/ in the link. Only the Group Owner gets it. */
  invite: string | null;
}

export type Created = { kind: 'created'; group: string } | { kind: 'too-many' };

export type Joined = { kind: 'joined'; group: string } | { kind: 'ended' | 'full' | 'too-many' };

/** What an invite shows, before the person decides. */
export type Invitation =
  /** There is no such invite, or not any more. */
  | { kind: 'ended' }
  /** A Pending User sees nothing else, because they see nothing about other people. It waits for the approval. */
  | { kind: 'waiting'; name: string }
  /** They are in the Group already. */
  | { kind: 'member'; name: string; group: string }
  | { kind: 'open' | 'full'; name: string; owner: string | null };

/** An invite that someone opened while they waited for the approval. It is in their Profile. */
export interface RememberedInvite {
  /** As it was when they opened it. */
  groupName: string;
  /** Both while it waits for the approval. Only the last invite to each Group stays. */
  token?: string;
  group?: string;
  /** Why they did not enter: the link was replaced or the Group is gone, or 200 people were there already. */
  problem?: 'ended' | 'full';
}
