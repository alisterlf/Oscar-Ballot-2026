import { editionOf } from './edition';

describe('the Edition of the app', () => {
  beforeEach(() => sessionStorage.clear());

  it('is the one people are playing', () => {
    expect(editionOf('')).toBe('2026');
    expect(editionOf('?edition=2019')).toBe('2026');
  });

  it('is the made-up one only in the tab that asked for it, until it asks for another', () => {
    expect(editionOf('?edition=trial')).toBe('trial');
    expect(editionOf('')).toBe('trial');
    expect(editionOf('?edition=2026')).toBe('2026');
    expect(editionOf('')).toBe('2026');
  });
});
