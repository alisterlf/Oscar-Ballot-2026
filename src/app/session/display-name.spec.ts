import { toDisplayName } from './display-name';

describe('a display name', () => {
  it('loses the spaces around it and repeated spaces inside', () => {
    expect(toDisplayName('  Ana   Souza ')).toBe('Ana Souza');
  });

  it('can have up to 30 characters', () => {
    expect(toDisplayName('a'.repeat(30))).toBe('a'.repeat(30));
    expect(toDisplayName('a'.repeat(31))).toBeNull();
  });

  it('cannot be empty', () => {
    expect(toDisplayName('')).toBeNull();
    expect(toDisplayName('   ')).toBeNull();
  });
});
