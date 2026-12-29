export type Approval = 'pending' | 'approved' | 'blocked';

export type Decision = 'approve' | 'unblock' | 'block' | 'make-scorekeeper' | 'remove-scorekeeper';

/** What Approved Users see of each other. */
export interface Card {
  id: string;
  displayName: string;
  photoUrl: string | null;
}

/** What the Admin sees of someone. Never the picks, because the Admin also plays. */
export interface Person {
  id: string;
  displayName: string;
  photoUrl: string | null;
  /** Null for people who joined before 2026-12-30, until they open the app again. */
  email: string | null;
  joinedAt: Date;
  /** How many Categories have both picks. */
  filled: number;
  /** The Groups whose invites they opened, while they wait for the approval. */
  invite: string | null;
  /** Whether they can enter Winners too. */
  isScorekeeper: boolean;
}
