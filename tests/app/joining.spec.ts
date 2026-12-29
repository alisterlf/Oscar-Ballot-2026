import { expect, test } from '@playwright/test';
import { enterCeremony, expireSignIn, hasSignInRecord, newPerson, signInWithGoogle } from './people';

test('a person signs in, joins and sees when the Ceremony is', async ({ page }) => {
  await enterCeremony(page, '2027', '2027-03-14T23:00:00Z');
  await page.goto('/');
  await signInWithGoogle(page, newPerson('Ana'));

  const name = page.getByLabel('Seu nome no app');
  await expect(name).toHaveValue('Ana');
  await name.fill(' ');
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText('Digite um nome com até 30 caracteres')).toBeVisible();
  await name.fill('Ana Souza');
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();

  await expect(page.getByText('Oi, Ana Souza')).toBeVisible();
  await expect(page.getByText('14 de março')).toBeVisible();
  await expect(page.getByText(/domingo.*20:00/)).toBeVisible();

  await page.reload();
  await expect(page.getByText('Oi, Ana Souza')).toBeVisible();
});

test('a person who does not want to join is erased', async ({ page }) => {
  const caio = newPerson('Caio');
  await page.goto('/');
  await signInWithGoogle(page, caio);
  await expect(page.getByRole('heading', { name: 'Antes de participar' })).toBeVisible();
  expect(await hasSignInRecord(page, caio)).toBe(true);

  await page.getByRole('button', { name: 'Não participar' }).click();
  await expect(page.getByText('seu registro de login foi apagado')).toBeVisible();
  expect(await hasSignInRecord(page, caio)).toBe(false);
});

test('the language a person chose follows them to another phone', async ({ page, browser }) => {
  const bia = newPerson('Bia');
  await page.goto('/');
  await signInWithGoogle(page, bia);
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText('Oi, Bia')).toBeVisible();
  await page.getByRole('button', { name: 'Idioma, tema e conta' }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.getByText('Hi, Bia')).toBeVisible();

  const otherPhone = await (await browser.newContext()).newPage();
  await otherPhone.goto('/');
  const opening = otherPhone.waitForEvent('popup');
  await otherPhone.getByRole('button', { name: 'Fazer login com o Google' }).click();
  await (await opening).getByText(bia.email).click();
  await expect(otherPhone.getByText('Hi, Bia')).toBeVisible();
});

test('joining without a connection says so, and works once it is back', async ({ page, context }) => {
  await page.goto('/');
  await signInWithGoogle(page, newPerson('Duda'));
  await expect(page.getByRole('heading', { name: 'Antes de participar' })).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText('Não deu certo. Confira sua conexão e tente de novo.')).toBeVisible({ timeout: 15_000 });

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText('Oi, Duda')).toBeVisible();
});

test('opening the app without a connection, long after signing in, says so', async ({ page, context }) => {
  await page.goto('/');
  await signInWithGoogle(page, newPerson('Enzo'));
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText('Oi, Enzo')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByText('Oi, Enzo')).toBeVisible();
  await expireSignIn(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('O app não abriu.')).toBeVisible({ timeout: 15_000 });

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByText('Oi, Enzo')).toBeVisible();
});
