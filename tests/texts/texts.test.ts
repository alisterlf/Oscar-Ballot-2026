import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../../src/app/nominees/nominee-list.ts';

type Texts = string | Texts[] | { [key: string]: Texts };

const load = (language: string): Texts => JSON.parse(readFileSync(`public/i18n/${language}.json`, 'utf8'));
const english = load('en-US');
const portuguese = load('pt-BR');

/** Every text with the path that leads to it, such as "privacy.sections.0.title". */
function flatten(texts: Texts, path = ''): Map<string, string> {
  if (typeof texts === 'string') return new Map([[path, texts]]);
  return new Map(Object.entries(texts).flatMap(([key, value]) => [...flatten(value, path ? `${path}.${key}` : key)]));
}

function filesIn(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => join(folder, file));
}

const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map(([, name]) => name).sort();

describe('the texts of the app', () => {
  it('exist in both languages', () => {
    expect([...flatten(portuguese).keys()].sort()).toEqual([...flatten(english).keys()].sort());
  });

  it.each([
    ['en-US', english],
    ['pt-BR', portuguese],
  ])('are never empty in %s', (_, texts) => {
    const empty = [...flatten(texts)].filter(([, text]) => !text.trim()).map(([path]) => path);
    expect(empty).toEqual([]);
  });

  it('fill in the same values in both languages', () => {
    const inPortuguese = flatten(portuguese);
    for (const [path, text] of flatten(english)) {
      expect(placeholders(inPortuguese.get(path) ?? ''), path).toEqual(placeholders(text));
    }
  });

  it('name every role a Credit can have', () => {
    expect([...flatten(english).keys()].filter((path) => path.startsWith('roles.'))).toEqual(ROLES.map((role) => `roles.${role}`));
  });

  it('include every text a screen asks for', () => {
    const screens = filesIn('src/app').filter((file) => /(?<!\.spec)\.(ts|html)$/.test(file));
    const asked = screens.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/'([\w.]+)'\s*\|\s*translate/g)].map(([, key]) => key));
    const known = [...flatten(english).keys()];
    const missing = asked.filter((key) => !known.some((path) => path === key || path.startsWith(`${key}.`)));
    expect(asked.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });
});
