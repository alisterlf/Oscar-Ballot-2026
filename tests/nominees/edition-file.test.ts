import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { check } from '../../load/check.ts';
import { type EditionFile, readEditionFiles, toNomineeList } from '../../load/edition-file.ts';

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

describe('a draft', () => {
  // Both load scripts get their files here, so what is left out is never published, not even on a temporary link.
  it('is never loaded, and neither are the Winners', () => {
    const folder = mkdtempSync(join(tmpdir(), 'editions-'));
    try {
      for (const name of ['2026.json', '2026.winners.json', '2027.draft.json', 'draft-2027.json', '2027.json.bak']) writeFileSync(join(folder, name), '{}');
      expect([...readEditionFiles(folder).keys()]).toEqual(['2026']);
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  // None after the announcement, when the draft becomes the Edition's file.
  it.each(readdirSync('editions').filter((name) => name.endsWith('.draft.json')))('has nothing that would stop the load, in %s', (name) => {
    const draft: EditionFile = JSON.parse(readFileSync(join('editions', name), 'utf8'));
    const { stops, warnings } = check(draft);
    expect(stops).toEqual([]);
    expect(warnings.filter((warning) => warning.includes('same color'))).toEqual([]);
  });
});
