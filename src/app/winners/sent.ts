import type { Announcement } from '../../../scoring/scoring';

/** One entry in the history of an Edition, with when the server got it. */
export interface Sent extends Announcement {
  at: Date;
}

/** The Winners that a Category has now. */
export const winnersOf = (category: string, announcements: Sent[]): string[] => announcements.filter((sent) => sent.category === category).at(-1)?.winners ?? [];

export const sameWinners = (some: string[], others: string[]): boolean => some.length === others.length && some.every((winner) => others.includes(winner));
