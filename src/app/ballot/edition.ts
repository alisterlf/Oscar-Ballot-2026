/** The Edition people are playing. 2026 is the rehearsal, until the 2027 Nominees are announced. */
const CURRENT = '2026';

/** Made up, to try on the live app what only happens after the Lock. load/trial.ts makes it and erases it. */
export const TRIAL = 'trial';

const KEY = 'edition';

/** Only a tab opened with "?edition=trial" shows the made-up one, until it is closed. */
export function editionOf(search: string): string {
  try {
    const asked = new URLSearchParams(search).get(KEY);
    if (asked) sessionStorage.setItem(KEY, asked);
    return sessionStorage.getItem(KEY) === TRIAL ? TRIAL : CURRENT;
  } catch {
    return CURRENT; // This browser blocks storage.
  }
}

export const EDITION = editionOf(location.search);
