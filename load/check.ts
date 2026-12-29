import type { Category, Nominee, NomineeList } from '../src/app/nominees/nominee-list.ts';
import type { EditionFile } from './edition-file.ts';
import { checkShape } from './shape.ts';

const CATEGORIES = [
  'best-picture',
  'leading-actor',
  'leading-actress',
  'supporting-actor',
  'supporting-actress',
  'directing',
  'original-screenplay',
  'adapted-screenplay',
  'casting',
  'cinematography',
  'film-editing',
  'production-design',
  'costume-design',
  'makeup-and-hairstyling',
  'sound',
  'visual-effects',
  'original-score',
  'original-song',
  'animated-feature',
  'international-feature',
  'documentary-feature',
  'animated-short',
  'live-action-short',
  'documentary-short',
];

const FILM_ON_IMDB = /^tt\d{7,}$/;
const PERSON_ON_IMDB = /^nm\d{7,}$/;
const VIDEO_ON_YOUTUBE = /^[\w-]{11}$/;

/** Accents saved in one encoding and read in another, such as "Ã©" for "é", or lost altogether. */
const BROKEN_ACCENTS = /â€|á[º»]|[ÂÃÄÅÈÐÑ][\u0080-\u00BF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]|[\u0080-\u009F\uFFFD]/;

export interface Findings {
  /** Any of these keeps the list from being loaded. */
  stops: string[];
  warnings: string[];
}

/** Looks for mistakes in an Edition's file, and for what changed since it was last published. */
export function check(file: EditionFile, published?: NomineeList | null): Findings {
  const stops = checkShape(file);
  if (stops.length) return { stops, warnings: [] };
  return { stops: findStops(file, published), warnings: findWarnings(file, published) };
}

function findStops(file: EditionFile, published?: NomineeList | null): string[] {
  const stops: string[] = [];
  const ids = file.categories.map(({ id }) => id);
  for (const id of CATEGORIES) if (!ids.includes(id)) stops.push(`The Category "${id}" is missing`);
  for (const id of new Set(ids)) if (!CATEGORIES.includes(id)) stops.push(`"${id}" is not one of the ${CATEGORIES.length} Categories`);
  for (const id of repeated(ids)) stops.push(`The Category "${id}" is there twice`);

  const films = file.films.map(({ id }) => id);
  const nominees = file.categories.flatMap((category) => category.nominees);
  for (const id of repeated(nominees.map((nominee) => nominee.id))) stops.push(`The Nominee id "${id}" is used twice`);
  for (const id of repeated(films)) stops.push(`The Film id "${id}" is used twice`);
  for (const imdb of repeated(file.films.flatMap(({ imdb }) => imdb ?? []))) stops.push(`Two Films have the IMDb id "${imdb}"`);
  for (const { id, film } of nominees) if (!films.includes(film)) stops.push(`"${id}" points to the Film "${film}", which is not in the file`);

  for (const category of file.categories) {
    const seen = new Map<string, string>();
    for (const nominee of category.nominees) {
      const entries = entriesOf(category, nominee);
      const first = entries.map((entry) => seen.get(entry)).find(Boolean);
      if (first) stops.push(`"${nominee.id}" and "${first}" are the same Nominee`);
      else for (const entry of entries) seen.set(entry, nominee.id);
    }
  }

  for (const part of [...file.categories.map(({ id, name }) => ({ id, name })), ...nominees, ...file.films]) {
    for (const text of textsIn(part)) {
      // Some systems send an accent as a character of its own, which looks right and compares wrong.
      if (BROKEN_ACCENTS.test(text) || text !== text.normalize('NFC')) stops.push(`Broken accents in "${part.id}": ${text}`);
    }
  }

  const checkLink = (id: string, link: string | undefined, kind: RegExp, what: string) => {
    if (link !== undefined && !kind.test(link)) stops.push(`"${id}" has "${link}" where the ${what} belongs`);
  };
  for (const { id, imdb } of file.films) checkLink(id, imdb, FILM_ON_IMDB, 'IMDb id of a Film');
  for (const { id, credits, song } of nominees) {
    for (const { imdb } of credits) checkLink(id, imdb, PERSON_ON_IMDB, 'IMDb id of a person');
    checkLink(id, song?.youtube, VIDEO_ON_YOUTUBE, 'id of a YouTube video');
  }

  const removed = new Set(file.removed?.map(({ id }) => id));
  for (const { id } of nominees) if (removed.has(id)) stops.push(`"${id}" is in the list and under "removed"`);
  const places = placesOf(file);
  for (const [id, place] of placesOf(published)) {
    if (places.has(id)) {
      if (places.get(id) !== place) stops.push(`"${id}" was published for another Film or Category: give the new one its own id`);
    } else if (!removed.has(id)) {
      stops.push(`"${id}" was published and is not in the file: mark it as withdrawn, or say why under "removed"`);
    }
  }

  return stops;
}

function findWarnings(file: EditionFile, published?: NomineeList | null): string[] {
  const warnings: string[] = [];
  const nominees = file.categories.flatMap((category) => category.nominees);
  for (const { id, title, imdb } of file.films) {
    if (!title['pt-BR']) warnings.push(`Brazilian title to confirm: "${id}"`);
    if (!imdb) warnings.push(`No IMDb id: "${id}"`);
    if (!nominees.some(({ film }) => film === id)) warnings.push(`No Nominee for the Film "${id}"`);
  }
  for (const { id, credits, song } of nominees) {
    for (const { name, roles, imdb } of credits) {
      if (!roles.length) warnings.push(`Role to confirm: ${name}, in "${id}"`);
      if (!imdb) warnings.push(`No IMDb id: ${name}, in "${id}"`);
    }
    if (song && !song.youtube) warnings.push(`No YouTube video: "${id}"`);
  }

  for (const { id, country } of file.categories.find(({ id }) => id === 'international-feature')?.nominees ?? []) {
    if (!country) warnings.push(`No country: "${id}"`);
  }

  const people = nominees.flatMap(({ credits }) => credits).filter(({ imdb }) => imdb);
  for (const [name, imdb] of severalValues(people.map(({ name, imdb }) => [name, imdb!]))) warnings.push(`${name} has two IMDb ids: ${imdb.join(' and ')}`);
  for (const [imdb, names] of severalValues(people.map(({ name, imdb }) => [imdb!, name]))) warnings.push(`${imdb} is the IMDb id of two people: ${names.join(' and ')}`);

  for (const { id, nominees } of file.categories) {
    const usual = id === 'best-picture' ? 10 : 5;
    if (nominees.length !== usual) warnings.push(`"${id}" has ${nominees.length} Nominees, and usually has ${usual}`);
    const colors = file.films.filter((film) => nominees.some((nominee) => nominee.film === film.id)).map((film): [string, string] => [film.colors.join(), film.id]);
    for (const [, same] of severalValues(colors)) warnings.push(`${same.map((film) => `"${film}"`).join(' and ')} have the same color in "${id}"`);
  }
  const names = namesOf(file);
  for (const [id, before] of namesOf(published)) {
    // Right for a corrected name, and wrong for another person, who would get everyone's picks.
    if (names.has(id) && names.get(id) !== before) warnings.push(`"${id}" was published as ${before} and is now ${names.get(id)}`);
  }
  for (const { id, colors } of published?.films ?? []) {
    const now = file.films.find((film) => film.id === id)?.colors;
    if (now && now.join() !== colors.join()) warnings.push(`"${id}" changes color, and people have already seen it`);
  }

  return warnings;
}

function repeated(values: string[]): Set<string> {
  return new Set(values.filter((value, index) => values.indexOf(value) !== index));
}

/**
 * What makes a Nominee different from the others in its Category: the Film, and the people or the song when
 * they are what is nominated. People count by name and by IMDb id, in case one of them was typed differently.
 */
function entriesOf({ nominates }: Category, { film, credits, song }: Nominee): string[] {
  if (nominates === 'film') return [film];
  if (nominates === 'song') return [`${film} ${song?.title.toLowerCase()}`];
  const entries = [credits.map(({ name }) => name)];
  if (credits.every(({ imdb }) => imdb)) entries.push(credits.map(({ imdb }) => imdb!));
  return entries.map((people) => [film, ...people.sort()].join(' '));
}

/** What each Nominee is called, besides its Film. */
function namesOf(list: Pick<NomineeList, 'categories'> | null | undefined): Map<string, string> {
  const named = list?.categories.filter(({ nominates }) => nominates !== 'film') ?? [];
  return new Map(named.flatMap(({ nominees }) => nominees.map(({ id, song, credits }) => [id, song?.title ?? credits.map(({ name }) => name).join(' and ')])));
}

function textsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(textsIn) : [];
}

/** The Category and the Film of each Nominee. They never change, because people's picks point to the Nominee's id. */
function placesOf(list: Pick<NomineeList, 'categories'> | null | undefined): Map<string, string> {
  return new Map(list?.categories.flatMap((category) => category.nominees.map(({ id, film }) => [id, `${category.id} ${film}`])));
}

/** The keys that come with more than one value. */
function severalValues(pairs: [key: string, value: string][]): [string, string[]][] {
  const values = new Map<string, Set<string>>();
  for (const [key, value] of pairs) values.set(key, (values.get(key) ?? new Set()).add(value));
  return [...values].filter(([, each]) => each.size > 1).map(([key, each]) => [key, [...each]]);
}
