import { expect, type Page, test } from '@playwright/test';
import { newPerson, type Person, signInAgainWithGoogle, signInWithGoogle } from './people';

async function join(page: Page, person: Person): Promise<void> {
  await page.goto('/');
  await signInWithGoogle(page, person);
  await page.getByRole('button', { name: 'Aceitar e participar' }).click();
  await expect(page.getByText(`Oi, ${person.name}`)).toBeVisible();
}

const pick = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('a person fills in two Categories and finds them on another phone', async ({ page, browser }) => {
  const ana = newPerson('Ana');
  await join(page, ana);
  await expect(page.getByRole('listitem')).toHaveCount(24);
  await expect(page.getByRole('button', { name: 'Ver só as 24 que faltam' })).toBeVisible();

  await page.getByRole('link', { name: /Melhor Filme/ }).click();
  await expect(page.getByRole('heading', { name: 'Melhor Filme' })).toBeFocused();
  await page.getByRole('link', { name: 'IMDb: Pecadores' }).click();
  await expect(page.getByRole('heading', { name: 'Pecadores' })).toBeFocused();
  await expect(page.getByRole('link', { name: /Ryan Coogler/ })).toHaveAttribute('href', 'https://www.imdb.com/name/nm3363032/');
  await page.getByRole('button', { name: 'Voltar para Melhor Filme' }).click();
  await pick(page, 'Vai ganhar: Pecadores').click();
  await pick(page, 'Torcida: O Agente Secreto').click();
  await page.getByRole('link', { name: 'Próxima' }).click();

  await expect(page.getByRole('heading', { name: 'Ator', exact: true })).toBeVisible();
  await pick(page, 'Vai ganhar: Wagner Moura').click();
  await pick(page, 'Torcida: Wagner Moura').click();
  await expect(pick(page, 'Torcida: Wagner Moura')).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Ver só as 22 que faltam' })).toBeVisible();
  await page.getByRole('button', { name: 'Ver só a 1 em que torço por outro' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toContainText('Melhor Filme');

  const otherPhone = await (await browser.newContext()).newPage();
  await otherPhone.goto('/category/best-picture');
  // Saving the last pick takes a moment, and the other phone reads only once.
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole('button', { name: 'Ver só as 22 que faltam' })).toBeVisible({ timeout: 3000 });
  }).toPass();
  await signInAgainWithGoogle(otherPhone, ana);
  await expect(pick(otherPhone, 'Vai ganhar: Pecadores')).toHaveAttribute('aria-pressed', 'true');
  await expect(pick(otherPhone, 'Torcida: O Agente Secreto')).toHaveAttribute('aria-pressed', 'true');
  await expect(pick(otherPhone, 'Torcida: Pecadores')).toHaveAttribute('aria-pressed', 'false');
});

test('a pick without a connection goes back and says so, and is not sent later', async ({ page, context }) => {
  await join(page, newPerson('Bia'));
  await page.getByRole('link', { name: /^Som/ }).click();
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await pick(page, 'Vai ganhar: Pecadores').click();
  await expect(page.getByText('Essa escolha não foi salva. Confira sua conexão e tente de novo.')).toBeVisible({ timeout: 15_000 });
  await expect(pick(page, 'Vai ganhar: Pecadores')).toHaveAttribute('aria-pressed', 'false');

  await context.setOffline(false);
  await page.reload();
  await expect(pick(page, 'Vai ganhar: Pecadores')).toHaveAttribute('aria-pressed', 'false');
  await pick(page, 'Vai ganhar: Pecadores').click();
  await expect(pick(page, 'Vai ganhar: Pecadores')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Essa escolha não foi salva.')).toBeHidden();
});
