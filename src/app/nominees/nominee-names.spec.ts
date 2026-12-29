import type { Film, Nominee } from './nominee-list';
import { namesOf } from './nominee-names';

const film: Film = { id: 'secret', title: { 'en-US': 'The Secret Agent', 'pt-BR': 'O Agente Secreto' }, colors: ['#111111', '#eeeeee'] };
const nominee = (names: string[], others: Partial<Nominee> = {}): Nominee => ({ id: 'any', film: 'secret', credits: names.map((name) => ({ name, roles: [] })), ...others });

describe('the names of a Nominee', () => {
  it('are the Film and who made it', () => {
    expect(namesOf('film', nominee(['Ana', 'Bia']), film, 'pt-BR')).toMatchObject({ name: 'O Agente Secreto', detail: 'Ana, Bia' });
    expect(namesOf('film', nominee(['Ana', 'Bia', 'Caio', 'Duda']), film, 'en-US')).toMatchObject({ name: 'The Secret Agent', detail: 'Ana, Bia +2' });
  });
  it('are the Film and its country', () => {
    expect(namesOf('film', nominee([], { country: { 'en-US': 'Brazil', 'pt-BR': 'Brasil' } }), film, 'pt-BR').detail).toBe('Brasil');
  });
  it('are the person and the Film, with the colors the other way around', () => {
    expect(namesOf('person', nominee(['Wagner Moura']), film, 'pt-BR')).toEqual({
      name: 'Wagner Moura',
      detail: 'O Agente Secreto',
      poster: { text: 'Wagner Moura', colors: ['#eeeeee', '#111111'] },
    });
  });
  it('are the song and the Film, with the poster of the Film', () => {
    expect(namesOf('song', nominee(['EJAE'], { song: { title: 'Golden' } }), film, 'en-US')).toMatchObject({
      name: 'Golden',
      detail: 'The Secret Agent',
      poster: { text: 'The Secret Agent' },
    });
  });
});
