import { describe, expect, it } from 'vitest';
import { readEditionFiles, toNomineeList } from '../../load/edition-file.ts';

describe('an Edition file', () => {
  const file = readEditionFiles().get('2026')!;
  const { categories, films } = toNomineeList(file);
  const title = (id: string) => films.find((film) => film.id === id)?.title;

  it("shows the Academy's title in Portuguese until someone confirms the Brazilian one", () => {
    expect(title('butterfly')).toEqual({ 'en-US': 'Butterfly', 'pt-BR': 'Butterfly' });
    expect(title('sinners')).toEqual({ 'en-US': 'Sinners', 'pt-BR': 'Pecadores' });
  });

  it('keeps the reasons for removing a Nominee out of the app', () => {
    const list = toNomineeList({ ...file, removed: [{ id: 'casting-weapons', reason: 'Our mistake' }] });
    expect(Object.keys(list).sort()).toEqual(['categories', 'films']);
    expect(categories).toHaveLength(24);
  });
});
