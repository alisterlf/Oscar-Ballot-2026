import type { Film, Nominee } from './nominee-list';
import { namesOf } from './nominee-names';

const film: Film = { id: 'secret', title: { 'en-US': 'The Secret Agent', 'pt-BR': 'O Agente Secreto' }, colors: ['#111111', '#eeeeee'] };
const nominee = (names: string[], others: Partial<Nominee> = {}): Nominee => ({ id: 'any', film: 'secret', credits: names.map((name) => ({ name, roles: [] })), ...others });

describe('the image of a Nominee', () => {
  const images = { films: { secret: '/film.jpg' }, nominees: { any: '/photo.jpg' } };
  it('is the photo of a person', () => expect(namesOf('person', nominee(['Wagner Moura']), film, 'pt-BR', images).poster.image).toBe('/photo.jpg'));
  it('is the poster of the Film for everything else', () => {
    expect(namesOf('film', nominee([]), film, 'pt-BR', images).poster.image).toBe('/film.jpg');
    expect(namesOf('song', nominee(['EJAE'], { song: { title: 'Golden' } }), film, 'pt-BR', images).poster.image).toBe('/film.jpg');
  });
  it('is never the poster in place of a missing photo', () => {
    expect(namesOf('person', nominee(['Wagner Moura']), film, 'pt-BR', { ...images, nominees: {} }).poster.image).toBeUndefined();
  });
});

describe('the names of a Nominee', () => {
  it('are the Film and who made it', () => {
    expect(namesOf('film', nominee(['Ana', 'Bia']), film, 'pt-BR', null)).toMatchObject({ name: 'O Agente Secreto', detail: 'Ana, Bia' });
    expect(namesOf('film', nominee(['Ana', 'Bia', 'Caio', 'Duda']), film, 'en-US', null)).toMatchObject({ name: 'The Secret Agent', detail: 'Ana, Bia +2' });
  });
  it('are the Film and its country', () => {
    expect(namesOf('film', nominee([], { country: { 'en-US': 'Brazil', 'pt-BR': 'Brasil' } }), film, 'pt-BR', null).detail).toBe('Brasil');
  });
  it('are the person and the Film, with the colors the other way around', () => {
    expect(namesOf('person', nominee(['Wagner Moura']), film, 'pt-BR', null)).toEqual({
      name: 'Wagner Moura',
      detail: 'O Agente Secreto',
      poster: { text: 'Wagner Moura', colors: ['#eeeeee', '#111111'] },
    });
  });
  it('are the song and the Film, with the poster of the Film', () => {
    expect(namesOf('song', nominee(['EJAE'], { song: { title: 'Golden' } }), film, 'en-US', null)).toMatchObject({
      name: 'Golden',
      detail: 'The Secret Agent',
      poster: { text: 'The Secret Agent' },
    });
  });
});
