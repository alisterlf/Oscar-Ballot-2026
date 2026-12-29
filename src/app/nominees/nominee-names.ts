import type { Language } from '../language/language';
import type { Category, Film, Nominee } from './nominee-list';

export interface NomineeNames {
  /** What the person picks: the Film, the people or the song. */
  name: string;
  /** What helps to tell it from the others. */
  detail: string;
  /** What a Text Poster shows, with its background and letters. */
  poster: { text: string; colors: Film['colors'] };
}

/** How a Nominee is called on the screens, in one language. */
export function namesOf(nominates: Category['nominates'], nominee: Nominee, film: Film, language: Language): NomineeNames {
  const title = film.title[language];
  const people = nominee.credits.map(({ name }) => name);
  const [background, letters] = film.colors;
  if (nominates === 'person') {
    const name = new Intl.ListFormat(language).format(people);
    return { name, detail: title, poster: { text: name, colors: [letters, background] } };
  }
  const poster = { text: title, colors: film.colors };
  if (nominates === 'song') return { name: nominee.song!.title, detail: title, poster };
  const more = people.length > 2 ? ` +${people.length - 2}` : '';
  return { name: title, detail: nominee.country?.[language] ?? people.slice(0, 2).join(', ') + more, poster };
}
