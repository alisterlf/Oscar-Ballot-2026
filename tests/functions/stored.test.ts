import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STORED } from '../../functions/src/accounts/stored.ts';
import { BLOCKING } from '../../functions/src/people/blocking.ts';

/** Every collection the access rules mention, such as "users" or "groups/members". */
function collectionsIn(rules: string): string[] {
  const found: string[] = [];
  const open: string[] = [];
  for (const [text, path] of rules.replace(/\/\/.*/g, '').matchAll(/match\s+(\/\S+)\s*\{|\{|\}/g)) {
    if (text === '}') {
      open.pop();
      continue;
    }
    open.push(path ?? '');
    const segments = open.join('').replace('/databases/{database}/documents', '').split('/').slice(1);
    if (path && segments.length) found.push(segments.filter((segment) => !segment.startsWith('{')).join('/'));
  }
  return found;
}

describe('the list of what the database holds about people', () => {
  it('covers every collection in the access rules', () => {
    const collections = collectionsIn(readFileSync('firestore.rules', 'utf8'));
    expect(collections).toContain('users');
    const missing = collections.filter((collection) => !(collection in STORED));
    expect(missing, 'Say in functions/src/accounts/stored.ts how to erase a person from these').toEqual([]);
  });

  it('would notice a new collection, even inside another one', () => {
    const rules = `match /databases/{database}/documents {
      function open() { return true; }
      match /groups/{group} { allow get: if open();
        match /members/{person} { allow get: if open(); }
      }
      match /ballots/{ballot} { allow get: if open(); }
    }`;
    expect(collectionsIn(rules)).toEqual(['groups', 'groups/members', 'ballots']);
  });

  // While the Profile is there, the app still opens for the person, who can try again.
  it('erases the Profile last', () => {
    expect(Object.keys(STORED).at(-1)).toBe('users');
  });
});

describe('the list of what blocking does to each part', () => {
  it('has the same parts as the list of what the database holds', () => {
    expect(Object.keys(BLOCKING).sort(), 'Say in functions/src/people/blocking.ts what blocking does to each of these').toEqual(Object.keys(STORED).sort());
  });
});
