import { type Role, ROLES } from '../src/app/nominees/nominee-list.ts';
import type { EditionFile } from './edition-file.ts';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COLOR = /^#[0-9a-f]{6}$/;

const isText = (value: unknown) => typeof value === 'string' && value !== '' && value === value.trim();

/** What is missing or misspelled in the file. The other checks count on finding nothing here. */
export function checkShape(file: EditionFile): string[] {
  const stops: string[] = [];
  const need = (right: boolean, message: string) => {
    if (!right) stops.push(message);
    return right;
  };
  const needFields = (part: object | undefined, owner: string, known: string[]) => {
    for (const field of Object.keys(part ?? {})) need(known.includes(field), `"${owner}" has "${field}", which is not a field`);
  };
  const needId = (id: string) => need(isText(id) && ID.test(id), `"${id}" is not an id: use small letters, numbers and "-"`);
  const needBothLanguages = (texts: { [language: string]: string } | undefined, owner: string, field: string) =>
    need(isText(texts?.['en-US']) && isText(texts?.['pt-BR']), `"${owner}": "${field}" needs a text in both languages`);

  needFields(file, 'The file', ['categories', 'films', 'removed']);
  for (const [field, list] of [
    ['categories', file.categories],
    ['films', file.films],
    ['removed', file.removed ?? []],
  ] as const) {
    if (!need(Array.isArray(list), `"${field}" needs a list`)) return stops;
  }

  for (const category of file.categories) {
    needId(category.id);
    needFields(category, category.id, ['id', 'name', 'nominates', 'nominees']);
    needBothLanguages(category.name, category.id, 'name');
    need(['film', 'person', 'song'].includes(category.nominates), `"${category.id}": "nominates" needs to be "film", "person" or "song"`);
    if (!need(Array.isArray(category.nominees), `"${category.id}": "nominees" needs a list`)) continue;

    for (const { id, credits, song, country, withdrawn, ...others } of category.nominees) {
      needId(id);
      needFields(others, id, ['film']);
      need([undefined, true].includes(withdrawn), `"${id}": "withdrawn" can only be true`);
      if (country !== undefined) needBothLanguages(country, id, 'country');
      needFields(song, id, ['title', 'youtube']);
      if (category.nominates === 'song') need(isText(song?.title), `"${id}" needs the title of the song`);

      if (!need(Array.isArray(credits), `"${id}": "credits" needs a list`)) continue;
      if (category.nominates === 'person') need(credits.length > 0, `"${id}" needs the person who was nominated`);
      for (const { name, roles, imdb, ...others } of credits) {
        needFields(others, id, []);
        need(isText(name), `"${id}": a Credit needs a name`);
        need(Array.isArray(roles), `"${id}": "roles" needs a list`);
        for (const role of roles ?? []) need(ROLES.includes(role as Role), `"${id}": "${role}" is not a role`);
      }
    }
  }

  for (const film of file.films) {
    needId(film.id);
    needFields(film, film.id, ['id', 'title', 'imdb', 'colors']);
    needFields(film.title, film.id, ['en-US', 'pt-BR']);
    need(isText(film.title?.['en-US']), `"${film.id}": "title" needs a text in English`);
    need(film.title?.['pt-BR'] === undefined || isText(film.title['pt-BR']), `"${film.id}": the Brazilian title is empty`);
    need(film.colors?.length === 2 && film.colors.every((color) => COLOR.test(color)), `"${film.id}": "colors" needs two colors, such as "#0a2a45"`);
  }

  for (const removed of file.removed ?? []) {
    needFields(removed, 'removed', ['id', 'reason']);
    need(isText(removed.id) && isText(removed.reason), '"removed" needs an id and a reason in every line');
  }
  return stops;
}
