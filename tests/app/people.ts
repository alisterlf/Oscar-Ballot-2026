import { expect, Page } from '@playwright/test';

const PROJECT = 'demo-awards-ballot';
/** The local test database and sign-in let this through without checking the rules. */
const asOwner = { Authorization: 'Bearer owner' };

export interface Person {
  name: string;
  email: string;
}

export function newPerson(name: string): Person {
  return { name, email: `${name.toLowerCase()}-${crypto.randomUUID()}@example.com` };
}

/** Goes through the fake Google window of the local test sign-in. */
export async function signInWithGoogle(page: Page, { name, email }: Person): Promise<void> {
  const opening = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Google/ }).click();
  const google = await opening;
  // The window shows its button a moment before the button works.
  await expect(async () => {
    await google.locator('#add-account-button button').click({ timeout: 1000 });
    await expect(google.locator('#email-input')).toBeVisible({ timeout: 1000 });
  }).toPass();
  await google.locator('#email-input').fill(email);
  await google.locator('#display-name-input').fill(name);
  await google.locator('#sign-in').click();
}

/** Picks an account that already signed in before, as on a second phone. */
export async function signInAgainWithGoogle(page: Page, { email }: Person): Promise<void> {
  const opening = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Google/ }).click();
  const google = await opening;
  // The whole row takes the click, not the text in it.
  const account = google.locator('.js-reuse-account', { hasText: email });
  // The window lists the accounts a moment before a click on them works.
  await expect(async () => {
    if (google.isClosed()) return;
    await Promise.all([google.waitForEvent('close', { timeout: 2000 }), account.click({ timeout: 1000 })]);
  }).toPass();
}

export async function hasSignInRecord(page: Page, { email }: Person): Promise<boolean> {
  const response = await page.request.post(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, { headers: asOwner, data: {} });
  expect(response.ok()).toBe(true);
  const { userInfo = [] }: { userInfo?: { email: string }[] } = await response.json();
  return userInfo.some((user) => user.email === email);
}

export async function enterCeremony(page: Page, edition: string, ceremonyAt: string): Promise<void> {
  const response = await page.request.patch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/editions/${edition}`, {
    headers: asOwner,
    data: { fields: { ceremonyAt: { timestampValue: ceremonyAt } } },
  });
  expect(response.ok()).toBe(true);
}

/** Makes the saved sign-in look an hour old, so the app has to renew it before using it. */
export async function expireSignIn(page: Page): Promise<void> {
  const expired = await page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const opening = indexedDB.open('firebaseLocalStorageDb');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const store = opening.result.transaction('firebaseLocalStorage', 'readwrite').objectStore('firebaseLocalStorage');
          const reading = store.getAll();
          reading.onsuccess = () => {
            const signIns = reading.result.filter(({ value }) => value?.stsTokenManager);
            for (const signIn of signIns) {
              signIn.value.stsTokenManager.expirationTime = 0;
              store.put(signIn);
            }
            store.transaction.oncomplete = () => resolve(signIns.length);
          };
        };
      }),
  );
  expect(expired).toBeGreaterThan(0);
}
