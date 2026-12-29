import { expect, type Page, test } from '@playwright/test';
import { hasWatched, join, newPerson, signInAgainWithGoogle } from './people';

const mark = (page: Page, film: string) => page.getByRole('button', { name: `Visto: ${film}`, exact: true });
const openFilms = (page: Page) => page.getByRole('navigation').getByRole('link', { name: 'Filmes' }).click();

test('a person marks what they have watched, and finds it in the Categories and on another phone', async ({ page, browser }) => {
  const ana = newPerson('Ana');
  await join(page, ana);
  await openFilms(page);
  await expect(page.getByRole('heading', { name: /^0\/50/ })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(50);

  await mark(page, 'Pecadores').click();
  await mark(page, 'F1: O Filme').click();
  await mark(page, 'O Agente Secreto').click();
  await mark(page, 'O Agente Secreto').click();
  await expect(mark(page, 'Pecadores')).toHaveAttribute('aria-pressed', 'true');
  await expect(mark(page, 'O Agente Secreto')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('heading', { name: /^2\/50/ })).toBeVisible();

  await page.getByRole('link', { name: 'Cartela' }).click();
  await page.getByRole('link', { name: /^Som/ }).click();
  await expect(page.getByText('Você viu 2 de 5 filmes')).toBeVisible();
  await expect(page.getByRole('navigation')).toBeHidden();
  await mark(page, 'F1: O Filme').click();
  await expect(page.getByText('Você viu 1 de 5 filmes')).toBeVisible();

  const otherPhone = await (await browser.newContext()).newPage();
  await otherPhone.goto('/films');
  // Saving the last mark takes a moment, and the other phone reads only once.
  await expect(async () => {
    await page.reload();
    await expect(page.getByText('Você viu 1 de 5 filmes')).toBeVisible({ timeout: 3000 });
  }).toPass();
  await signInAgainWithGoogle(otherPhone, ana);
  await expect(otherPhone.getByRole('heading', { name: /^1\/50/ })).toBeVisible();
  await expect(mark(otherPhone, 'Pecadores')).toHaveAttribute('aria-pressed', 'true');
});

test('a mark without a connection stays, and is sent when it returns', async ({ page, context }) => {
  const id = await join(page, newPerson('Bia'));
  await openFilms(page);
  await context.setOffline(true);
  await mark(page, 'Pecadores').click();
  await expect(mark(page, 'Pecadores')).toHaveAttribute('aria-pressed', 'true');
  expect(await hasWatched(page, '2026', id)).toBe(false);

  await context.setOffline(false);
  await expect.poll(() => hasWatched(page, '2026', id), { timeout: 15_000 }).toBe(true);
  await expect(mark(page, 'Pecadores')).toHaveAttribute('aria-pressed', 'true');
});
