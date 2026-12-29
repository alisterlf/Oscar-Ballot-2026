import type { NomineeList } from '../src/app/nominees/nominee-list.ts';

/** Where TMDB keeps the images of one Film or person. The app adds https://image.tmdb.org/t/p/ and a size, such as w342, before it. */
export interface Found {
  poster?: string;
  photo?: string;
}

export interface Images {
  /** By Film id. */
  films: Record<string, string>;
  /** Photos of the people nominated for acting and Directing, by Nominee id. */
  nominees: Record<string, string>;
}

const AT_ONCE = 10;

export async function findImages(list: NomineeList, find: (imdb: string) => Promise<Found>): Promise<Images & { missing: string[] }> {
  const images: Images = { films: {}, nominees: {} };
  const missing: string[] = [];

  await inGroups(list.films, async ({ id, title, imdb }) => {
    const poster = imdb && (await find(imdb)).poster;
    if (poster) images.films[id] = poster;
    else missing.push(`No poster: ${title['en-US']}`);
  });
  const people = list.categories.filter(({ nominates }) => nominates === 'person').flatMap(({ nominees }) => nominees);
  await inGroups(people, async ({ id, credits: [{ name, imdb }] }) => {
    const photo = imdb && (await find(imdb)).photo;
    if (photo) images.nominees[id] = photo;
    else missing.push(`No photo: ${name}`);
  });
  return { ...images, missing };
}

/** Its errors are our own, because the original ones can have the key or TMDB's content in them. */
export function tmdb(key: string, request: typeof fetch = fetch): (imdb: string) => Promise<Found> {
  const isShort = /^[0-9a-f]{32}$/i.test(key);
  return async (imdb) => {
    const address = new URL(`https://api.themoviedb.org/3/find/${imdb}?external_source=imdb_id`);
    if (isShort) address.searchParams.set('api_key', key);
    const answer = await request(address, { headers: isShort ? {} : { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000) }).catch(() => {
      throw new Error('TMDB did not answer');
    });
    if (!answer.ok) throw new Error(`TMDB answered ${answer.status}`);
    const { movie_results: [film] = [], person_results: [person] = [] } = await answer.json().catch(() => {
      throw new Error('TMDB sent something else');
    });
    return { poster: film?.poster_path ?? undefined, photo: person?.profile_path ?? undefined };
  };
}

/** TMDB's terms want its content gone, or renewed, within six months. */
export function fiveMonthsAfter(date: Date): Date {
  const later = new Date(date);
  later.setUTCMonth(later.getUTCMonth() + 5);
  return later;
}

async function inGroups<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
  for (let start = 0; start < items.length; start += AT_ONCE) await Promise.all(items.slice(start, start + AT_ONCE).map(work));
}
