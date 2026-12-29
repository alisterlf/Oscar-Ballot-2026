import type { Language } from '../language/language';
import type { Category, Film, Nominee } from './nominee-list';

export interface NomineeLink {
  name: string;
  /** Texts in public/i18n: that it is the Film or the song, or what the person did. */
  what: string[];
  site: 'IMDb' | 'YouTube';
  /** Missing while nobody has confirmed it. */
  address?: string;
}

/** The Film and everyone credited, starting with what the Nominee is called by. */
export function linksOf(nominates: Category['nominates'], nominee: Nominee, film: Film, language: Language): NomineeLink[] {
  const ofFilm: NomineeLink = { name: film.title[language], what: ['links.film'], site: 'IMDb', address: film.imdb && `https://www.imdb.com/title/${film.imdb}/` };
  const ofPeople = nominee.credits.map(({ name, roles, imdb }): NomineeLink => ({
    name,
    what: roles.map((role) => `roles.${role}`),
    site: 'IMDb',
    address: imdb && `https://www.imdb.com/name/${imdb}/`,
  }));
  if (nominates === 'person') return [...ofPeople, ofFilm];
  if (!nominee.song) return [ofFilm, ...ofPeople];
  const { title, youtube } = nominee.song;
  return [{ name: title, what: ['links.song'], site: 'YouTube', address: youtube && `https://www.youtube.com/watch?v=${youtube}` }, ofFilm, ...ofPeople];
}
