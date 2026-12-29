import { expect, Page, test } from '@playwright/test';
import {
  hasBallot,
  hasCard,
  hasProfile,
  hasProgress,
  hasSignInRecord,
  hasWatched,
  isListedAsDeleted,
  join,
  newPerson,
  runDailyCleanup,
  saveBallot,
  saveCard,
  saveProfile,
  saveProgress,
  saveWatched,
  signedInDaysAgo,
  slowly,
} from './people';

const SERVER = '**/southamerica-east1/eraseAccount';

const question = (page: Page) => page.getByRole('heading', { name: 'Apagar sua conta?' });
const openEraseAccount = async (page: Page) => {
  await page.getByRole('button', { name: 'Idioma, tema e conta' }).click();
  await page.getByRole('menuitem', { name: 'Apagar minha conta' }).click();
  await expect(question(page)).toBeVisible();
};
// Exact, because the message that says it could not confirm has the same words in it.
const saysErased = (page: Page) => page.getByText('Sua conta foi apagada.', { exact: true });
const confirm = (page: Page) => page.getByRole('button', { name: 'Apagar minha conta' }).click();

test('a person erases their account, and nothing of it is left', async ({ page, browser }) => {
  const [ana, bia] = [newPerson('Ana'), newPerson('Bia')];
  const biaId = await join(await (await browser.newContext()).newPage(), bia);
  const anaId = await join(page, ana);
  await saveBallot(page, '2026', anaId);
  await saveBallot(page, '2026', biaId);
  await saveWatched(page, '2026', anaId);
  await saveWatched(page, '2026', biaId);
  // An Edition that has Ballots but was never saved itself.
  await saveBallot(page, '2031', anaId);
  await saveProgress(page, '2031', anaId);
  await saveCard(page, anaId);

  await openEraseAccount(page);
  await expect(page.getByText('Seu perfil: nome, e-mail, foto, idioma e aprovação')).toBeVisible();
  await expect(page.getByText('Os filmes que você marcou como vistos')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(question(page)).toBeHidden();
  await expect(page.getByText('Oi, Ana')).toBeVisible();
  expect(await hasProfile(page, anaId)).toBe(true);

  await page.getByRole('link', { name: 'Privacidade' }).click();
  await openEraseAccount(page);
  await confirm(page);
  await expect(saysErased(page)).toBeVisible(slowly);
  await expect(page.getByRole('button', { name: /Google/ })).toBeVisible();
  expect(await hasProfile(page, anaId)).toBe(false);
  expect(await hasBallot(page, '2026', anaId)).toBe(false);
  expect(await hasBallot(page, '2031', anaId)).toBe(false);
  expect(await hasProgress(page, '2031', anaId)).toBe(false);
  expect(await hasCard(page, anaId)).toBe(false);
  expect(await hasWatched(page, '2026', anaId)).toBe(false);
  expect(await hasSignInRecord(page, ana)).toBe(false);
  expect(await isListedAsDeleted(page, anaId)).toBe(true);

  expect(await hasProfile(page, biaId)).toBe(true);
  expect(await hasBallot(page, '2026', biaId)).toBe(true);
  expect(await hasWatched(page, '2026', biaId)).toBe(true);
  expect(await hasSignInRecord(page, bia)).toBe(true);
  expect(await isListedAsDeleted(page, biaId)).toBe(false);

  await page.reload();
  await expect(page.getByRole('button', { name: /Google/ })).toBeVisible();
  await expect(saysErased(page)).toBeHidden();
});

test('erasing without a connection says so, and works once it is back', async ({ page, context }) => {
  const caio = newPerson('Caio');
  const id = await join(page, caio);
  await openEraseAccount(page);

  await context.setOffline(true);
  await confirm(page);
  await expect(page.getByText('Não deu para confirmar que sua conta foi apagada.')).toBeVisible(slowly);
  expect(await hasProfile(page, id)).toBe(true);

  await context.setOffline(false);
  await confirm(page);
  await expect(saysErased(page)).toBeVisible(slowly);
  expect(await hasSignInRecord(page, caio)).toBe(false);
});

test('when the answer gets lost on the way, trying again finishes', async ({ page }) => {
  const duda = newPerson('Duda');
  const id = await join(page, duda);
  await page.route(SERVER, async (route) => {
    await route.fetch();
    await route.abort();
  });
  await openEraseAccount(page);
  await confirm(page);
  await expect(page.getByText('Não deu para confirmar que sua conta foi apagada.')).toBeVisible(slowly);
  expect(await hasSignInRecord(page, duda)).toBe(false);

  await page.unroute(SERVER);
  await confirm(page);
  await expect(saysErased(page)).toBeVisible(slowly);
  expect(await hasProfile(page, id)).toBe(false);
  expect(await isListedAsDeleted(page, id)).toBe(true);
});

test('the daily cleanup erases who never finished joining, and what was left behind', async ({ page }) => {
  const [late, recent, joined] = [newPerson('Enzo'), newPerson('Fabi'), newPerson('Gil')];
  const lateId = await signedInDaysAgo(page, late, 8);
  await signedInDaysAgo(page, recent, 6);
  const joinedId = await signedInDaysAgo(page, joined, 60);
  await saveProfile(page, joinedId);
  const leftBehindId = crypto.randomUUID();
  await saveProfile(page, leftBehindId);
  // An approval that arrived while the account was being erased.
  const onlyCardId = crypto.randomUUID();
  await saveCard(page, onlyCardId);

  expect(await runDailyCleanup(page)).toBe(true);
  expect(await hasSignInRecord(page, late)).toBe(false);
  expect(await isListedAsDeleted(page, lateId)).toBe(true);
  expect(await hasProfile(page, leftBehindId)).toBe(false);
  expect(await hasCard(page, onlyCardId)).toBe(false);
  expect(await hasSignInRecord(page, recent)).toBe(true);
  expect(await hasSignInRecord(page, joined)).toBe(true);
  expect(await hasProfile(page, joinedId)).toBe(true);
});
