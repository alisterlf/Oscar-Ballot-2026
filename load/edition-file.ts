import { readdirSync, readFileSync } from 'node:fs';
import type { Film, NomineeList, Texts } from '../src/app/nominees/nominee-list.ts';

const FOLDER = 'editions';

/** One file in editions/, as someone types it. */
export interface EditionFile extends Omit<NomineeList, 'films'> {
  /** A Film without a Brazilian title still needs someone to confirm it. */
  films: (Omit<Film, 'title'> & { title: Pick<Texts, 'en-US'> & Partial<Texts> })[];
  /** Nominees that were published by mistake. */
  removed?: { id: string; reason: string }[];
}

/** Every Edition ready to be loaded. A file with any other name, such as 2027.draft.json, is left out. */
export function readEditionFiles(folder = FOLDER): Map<string, EditionFile> {
  const editions = readdirSync(folder).flatMap((name) => /^(\d{4})\.json$/.exec(name)?.[1] ?? []);
  return new Map(editions.map((edition) => [edition, JSON.parse(readFileSync(pathOf(edition, folder), 'utf8'))]));
}

export function pathOf(edition: string, folder = FOLDER): string {
  return `${folder}/${edition}.json`;
}

export function toNomineeList({ categories, films }: EditionFile): NomineeList {
  return { categories, films: films.map((film) => ({ ...film, title: { 'pt-BR': film.title['en-US'], ...film.title } })) };
}
