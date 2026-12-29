import { describe, expect, it } from 'vitest';
import { fiveMonthsAfter, findImages, tmdb } from '../../load/images.ts';
import { readEditionFiles, toNomineeList } from '../../load/edition-file.ts';

const list = toNomineeList(readEditionFiles().get('2026')!);
/** Every Film has the poster /tt….jpg and every person the photo /nm….jpg. */
const everything = async (imdb: string) => ({ poster: `/${imdb}.jpg`, photo: `/${imdb}.jpg` });

describe('the image addresses', () => {
  it('are one poster per Film, and one photo per person nominated for acting or Directing', async () => {
    const { films, nominees, missing } = await findImages(list, everything);
    expect(Object.keys(films)).toHaveLength(50);
    expect(films['sinners']).toBe('/tt31193180.jpg');
    expect(Object.keys(nominees)).toHaveLength(25);
    expect(nominees['supporting-actor-sean-penn']).toBe('/nm0000576.jpg');
    expect(nominees['directing-ryan-coogler']).toBe('/nm3363032.jpg');
    expect(missing).toEqual([]);
  });

  it('say which are missing, by our own names', async () => {
    const { films, nominees, missing } = await findImages(list, async (imdb) => (['tt31193180', 'nm0000576'].includes(imdb) ? {} : everything(imdb)));
    expect(films).not.toHaveProperty('sinners');
    expect(nominees).not.toHaveProperty('supporting-actor-sean-penn');
    expect(missing).toEqual(['No poster: Sinners', 'No photo: Sean Penn']);
  });

  it('expire five months after the load', () => {
    expect(fiveMonthsAfter(new Date('2027-01-21T14:00:00Z'))).toEqual(new Date('2027-06-21T14:00:00Z'));
  });
});

describe('asking TMDB', () => {
  const token = 'eyJhbGciOiJIUzI1NiJ9.a-long-token.signature';
  const answering = (status: number, body: object, asked: Request[] = []) =>
    (async (address: URL, options: RequestInit) => {
      asked.push(new Request(address, options));
      return new Response(JSON.stringify(body), { status });
    }) as typeof fetch;

  it('looks a Film or a person up by IMDb id', async () => {
    const asked: Request[] = [];
    const film = await tmdb(token, answering(200, { movie_results: [{ poster_path: '/a.jpg' }], person_results: [] }, asked))('tt31193180');
    expect(film.poster).toBe('/a.jpg');
    expect(asked[0].url).toBe('https://api.themoviedb.org/3/find/tt31193180?external_source=imdb_id');
    expect(asked[0].headers.get('authorization')).toBe(`Bearer ${token}`);
    const person = await tmdb(token, answering(200, { movie_results: [], person_results: [{ profile_path: '/b.jpg' }] }))('nm0000576');
    expect(person.photo).toBe('/b.jpg');
  });

  it('finds nothing for an unknown id or a Film without a poster', async () => {
    expect((await tmdb(token, answering(200, { movie_results: [], person_results: [] }))('tt0000001')).poster).toBeUndefined();
    expect((await tmdb(token, answering(200, { movie_results: [{ poster_path: null }], person_results: [] }))('tt0000001')).poster).toBeUndefined();
  });

  it('takes the short kind of key too', async () => {
    const asked: Request[] = [];
    await tmdb('0123456789abcdef0123456789abcdef', answering(200, { movie_results: [], person_results: [] }, asked))('tt31193180');
    expect(new URL(asked[0].url).searchParams.get('api_key')).toBe('0123456789abcdef0123456789abcdef');
  });

  it('never repeats the key when something goes wrong', async () => {
    await expect(tmdb('0123456789abcdef0123456789abcdef', answering(401, { status_message: 'Invalid API key' }))('tt31193180')).rejects.toThrow(/^TMDB answered 401$/);
    // The real fetch refuses this header before connecting, and says the whole header in the error.
    await expect(tmdb('a-key-pasted\non-two-lines')('tt31193180')).rejects.toThrow(/^TMDB did not answer$/);
  });

  it('never repeats what TMDB sent when it cannot be read', async () => {
    const page = (async () => new Response('<html>something else</html>')) as typeof fetch;
    await expect(tmdb(token, page)('tt31193180')).rejects.toThrow(/^TMDB sent something else$/);
  });
});
