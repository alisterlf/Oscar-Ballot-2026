import { execFileSync } from 'node:child_process';
import { expect, Page } from '@playwright/test';

const PROJECT = 'demo-awards-ballot';
const SIGN_IN = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DATABASE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
/** The local test database and sign-in let this through without checking the rules. */
const asOwner = { Authorization: 'Bearer owner' };

/** For what asks the server: the first request also starts it. */
export const slowly = { timeout: 15_000 };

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

export async function hasSignInRecord(page: Page, person: Person): Promise<boolean> {
  return !!(await signInRecord(page, person));
}

async function signInRecord(page: Page, { email }: Person): Promise<{ localId: string } | undefined> {
  const response = await page.request.post(`${SIGN_IN}/projects/${PROJECT}/accounts:query`, { headers: asOwner, data: {} });
  expect(response.ok()).toBe(true);
  const { userInfo = [] }: { userInfo?: { email: string; localId: string }[] } = await response.json();
  return userInfo.find((user) => user.email === email);
}

export async function enterCeremony(page: Page, edition: string, ceremonyAt: string): Promise<void> {
  const response = await page.request.patch(`${DATABASE}/editions/${edition}`, {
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

/** Joins with the Google name, and resolves to the internal id. It can start at another address, such as an invite. */
export async function join(page: Page, person: Person, address = '/', sees = `Oi, ${person.name}`): Promise<string> {
  await page.goto(address);
  await signInWithGoogle(page, person);
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText(sees)).toBeVisible(slowly);
  const { localId } = (await signInRecord(page, person))!;
  return localId;
}

/** Someone who signed in that many days ago, and did nothing else. */
export async function signedInDaysAgo(page: Page, { name, email }: Person, days: number): Promise<string> {
  const id = crypto.randomUUID();
  const createdAt = String(Date.now() - days * 24 * 60 * 60 * 1000);
  const response = await page.request.post(`${SIGN_IN}/projects/${PROJECT}/accounts:batchCreate`, {
    headers: asOwner,
    data: { users: [{ localId: id, email, displayName: name, createdAt }] },
  });
  expect(response.ok()).toBe(true);
  return id;
}

export async function saveProfile(page: Page, id: string): Promise<void> {
  const response = await page.request.patch(`${DATABASE}/users/${id}`, {
    headers: asOwner,
    data: { fields: { displayName: { stringValue: 'Ana' }, joinedAt: { timestampValue: new Date().toISOString() } } },
  });
  expect(response.ok()).toBe(true);
}

/** As if the person had picked something in the Edition. */
export async function saveBallot(page: Page, edition: string, id: string, predictions: Record<string, string> = { sound: 'sound-sinners' }): Promise<void> {
  const fields = Object.fromEntries(Object.entries(predictions).map(([category, nominee]) => [category, { stringValue: nominee }]));
  const response = await page.request.patch(`${DATABASE}/editions/${edition}/ballots/${id}`, {
    headers: asOwner,
    data: { fields: { predictions: { mapValue: { fields } } } },
  });
  expect(response.ok()).toBe(true);
}

/** What the Admin's own approval would have made, without anyone approving. */
export async function saveCard(page: Page, id: string): Promise<void> {
  const response = await page.request.patch(`${DATABASE}/cards/${id}`, { headers: asOwner, data: { fields: { displayName: { stringValue: 'Ana' } } } });
  expect(response.ok()).toBe(true);
}

export async function saveProgress(page: Page, edition: string, id: string): Promise<void> {
  const response = await page.request.patch(`${DATABASE}/editions/${edition}/progress/${id}`, { headers: asOwner, data: { fields: { filled: { integerValue: 1 } } } });
  expect(response.ok()).toBe(true);
}

export async function hasCard(page: Page, id: string): Promise<boolean> {
  return exists(page, `${DATABASE}/cards/${id}`);
}

export async function hasProgress(page: Page, edition: string, id: string): Promise<boolean> {
  return exists(page, `${DATABASE}/editions/${edition}/progress/${id}`);
}

/** People who are waiting for the Admin, and never open the app. */
export async function saveWaiting(page: Page, count: number): Promise<void> {
  const writes = Array.from({ length: count }, () => ({
    update: {
      name: `projects/${PROJECT}/databases/(default)/documents/users/${crypto.randomUUID()}`,
      fields: { displayName: { stringValue: 'Ana' }, approval: { stringValue: 'pending' }, joinedAt: { timestampValue: new Date().toISOString() } },
    },
  }));
  const response = await page.request.post(`${DATABASE}:commit`, { headers: asOwner, data: { writes } });
  expect(response.ok()).toBe(true);
}

/** The owner's own command, on the local test project. */
export function makeAdmin({ email }: Person): void {
  execFileSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', 'functions/make-admin.ts', PROJECT, email], {
    env: { ...process.env, FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' },
    timeout: 15_000,
  });
}

/** Leaves the app open and comes back to it, as on a phone. */
export const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

export async function hasBallot(page: Page, edition: string, id: string): Promise<boolean> {
  return exists(page, `${DATABASE}/editions/${edition}/ballots/${id}`);
}

/** As if the person had marked a Film as Watched in the Edition. */
export async function saveWatched(page: Page, edition: string, id: string): Promise<void> {
  const response = await page.request.patch(`${DATABASE}/editions/${edition}/watched/${id}`, {
    headers: asOwner,
    data: { fields: { films: { mapValue: { fields: { sinners: { booleanValue: true } } } } } },
  });
  expect(response.ok()).toBe(true);
}

/** The ids of the Films that are marked in the database. */
export async function watchedFilms(page: Page, edition: string, id: string): Promise<string[]> {
  const response = await page.request.get(`${DATABASE}/editions/${edition}/watched/${id}`, { headers: asOwner });
  const { fields } = await response.json();
  return Object.keys(fields?.films?.mapValue?.fields ?? {}).sort();
}

export async function hasWatched(page: Page, edition: string, id: string): Promise<boolean> {
  return exists(page, `${DATABASE}/editions/${edition}/watched/${id}`);
}

export async function hasProfile(page: Page, id: string): Promise<boolean> {
  return exists(page, `${DATABASE}/users/${id}`);
}

/** Whether the id is in the list of deleted accounts, next to the daily copies. */
export async function isListedAsDeleted(page: Page, id: string): Promise<boolean> {
  return exists(page, `http://127.0.0.1:9199/storage/v1/b/${PROJECT}-backup/o/${encodeURIComponent(`deleted-accounts/${id}`)}`);
}

async function exists(page: Page, address: string): Promise<boolean> {
  const response = await page.request.get(address, { headers: asOwner });
  expect([200, 404]).toContain(response.status());
  return response.ok();
}

/** What Google does every day. Resolves to whether it worked. */
export const runDailyCleanup = (page: Page) => runScheduled(page, 'cleanUpAccounts');

/** What Google does every five minutes. Resolves to whether it worked. */
export const runCheck = (page: Page) => runScheduled(page, 'everyFiveMinutes');

async function runScheduled(page: Page, name: string): Promise<boolean> {
  const response = await page.request.post(`http://127.0.0.1:5001/functions/projects/${PROJECT}/triggers/southamerica-east1-${name}-0`, { data: {}, timeout: 30_000 });
  return response.ok();
}

/** The owner's own command for the made-up Edition, where picks close in that many minutes. */
export const makeTrial = (minutes: number) => trial(String(minutes));

export const eraseTrial = () => trial('erase');

function trial(what: string): void {
  execFileSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', 'load/trial.ts', PROJECT, what], { timeout: 15_000 });
}

/** What the Admin's approval does. The test that uses the real one is approving.spec.ts, because there is only one Admin. */
export async function approve(page: Page, id: string, name: string): Promise<void> {
  const writes = [
    {
      update: { name: `projects/${PROJECT}/databases/(default)/documents/users/${id}`, fields: { approval: { stringValue: 'approved' } } },
      updateMask: { fieldPaths: ['approval'] },
    },
    { update: { name: `projects/${PROJECT}/databases/(default)/documents/cards/${id}`, fields: { displayName: { stringValue: name }, photoUrl: { nullValue: null } } } },
  ];
  const response = await page.request.post(`${DATABASE}:commit`, { headers: asOwner, data: { writes } });
  expect(response.ok()).toBe(true);
}
