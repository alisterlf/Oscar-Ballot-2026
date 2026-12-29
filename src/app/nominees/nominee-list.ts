import type { Language } from '../language/language';

export type Texts = Record<Language, string>;

/** What a Credit did. The app names each one in public/i18n, under "roles". */
export const ROLES = [
  'acting',
  'directing',
  'production',
  'writing',
  'script-collaboration',
  'casting',
  'cinematography',
  'editing',
  'production-design',
  'set-decoration',
  'costume-design',
  'makeup-and-hairstyling',
  'sound',
  'visual-effects',
  'music',
  'lyrics',
] as const;
export type Role = (typeof ROLES)[number];

export interface Credit {
  name: string;
  /** Empty until someone confirms what the person did. */
  roles: Role[];
  imdb?: string;
}

export interface Nominee {
  id: string;
  film: string;
  song?: { title: string; youtube?: string };
  /** Only for international films. */
  country?: Texts;
  credits: Credit[];
  withdrawn?: boolean;
}

export interface Category {
  id: string;
  name: Texts;
  /** What the Nominees are called by: their Film, their Credits or their song. */
  nominates: 'film' | 'person' | 'song';
  nominees: Nominee[];
}

export interface Film {
  id: string;
  title: Texts;
  imdb?: string;
  /** The Text Poster's background and letters. */
  colors: [background: string, letters: string];
}

/** The Nominee list of one Edition, as the load saves it and the app reads it. */
export interface NomineeList {
  categories: Category[];
  films: Film[];
}
