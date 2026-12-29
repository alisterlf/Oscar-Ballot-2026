import type { Film, Nominee } from './nominee-list';
import { linksOf } from './nominee-links';

const film: Film = { id: 'secret', title: { 'en-US': 'The Secret Agent', 'pt-BR': 'O Agente Secreto' }, imdb: 'tt27847051', colors: ['#111111', '#eeeeee'] };
const FILM = { name: 'O Agente Secreto', what: ['links.film'], site: 'IMDb', address: 'https://www.imdb.com/title/tt27847051/' };

describe('the links of a Nominee', () => {
  it('are the Film, and then everyone credited with what they did', () => {
    const nominee: Nominee = {
      id: 'any',
      film: 'secret',
      credits: [
        { name: 'Ana', roles: ['directing', 'writing'], imdb: 'nm1' },
        { name: 'Bia', roles: ['production'], imdb: 'nm2' },
      ],
    };
    expect(linksOf('film', nominee, film, 'pt-BR')).toEqual([
      FILM,
      { name: 'Ana', what: ['roles.directing', 'roles.writing'], site: 'IMDb', address: 'https://www.imdb.com/name/nm1/' },
      { name: 'Bia', what: ['roles.production'], site: 'IMDb', address: 'https://www.imdb.com/name/nm2/' },
    ]);
  });

  it('start with the person, when the Category is for people', () => {
    const nominee: Nominee = { id: 'any', film: 'secret', credits: [{ name: 'Wagner Moura', roles: ['acting'], imdb: 'nm3' }] };
    expect(linksOf('person', nominee, film, 'pt-BR')).toEqual([{ name: 'Wagner Moura', what: ['roles.acting'], site: 'IMDb', address: 'https://www.imdb.com/name/nm3/' }, FILM]);
  });

  it('start with the song on YouTube, when the Category is for songs', () => {
    const nominee: Nominee = { id: 'any', film: 'secret', song: { title: 'Golden', youtube: 'yebNIHKAC4A' }, credits: [{ name: 'EJAE', roles: ['music'], imdb: 'nm4' }] };
    expect(linksOf('song', nominee, film, 'pt-BR')).toEqual([
      { name: 'Golden', what: ['links.song'], site: 'YouTube', address: 'https://www.youtube.com/watch?v=yebNIHKAC4A' },
      FILM,
      { name: 'EJAE', what: ['roles.music'], site: 'IMDb', address: 'https://www.imdb.com/name/nm4/' },
    ]);
  });

  it('keep whoever has no confirmed id, without an address', () => {
    const nominee: Nominee = { id: 'any', film: 'secret', song: { title: 'Golden' }, credits: [{ name: 'EJAE', roles: [] }] };
    const links = linksOf('song', nominee, { ...film, imdb: undefined }, 'en-US');
    expect(links.map(({ name, address }) => [name, address])).toEqual([
      ['Golden', undefined],
      ['The Secret Agent', undefined],
      ['EJAE', undefined],
    ]);
  });
});
