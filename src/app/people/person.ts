export type Approval = 'pending' | 'approved' | 'blocked';

/** What the Admin decides. Approving a Blocked User lets them back in. */
export type Decision = 'approve' | 'block';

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
  /** The Group whose invite brought them. */
  invite: string | null;
}
