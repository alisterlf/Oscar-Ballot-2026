import { expect, type Page, test } from '@playwright/test';
import { comeBack, hasCard, join, makeAdmin, newPerson, slowly } from './people';

// There is only one Admin, so this is one long test instead of several at the same time.
test('the Admin lets people in, shuts one out and lets them back in', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const [admin, bia, caio] = [newPerson('Admin'), newPerson('Bia'), newPerson('Caio')];
  const [biasPhone, caiosPhone] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];

  await join(page, admin);
  makeAdmin(admin);
  const biaId = await join(biasPhone, bia);
  const caioId = await join(caiosPhone, caio);
  await expect(biasPhone.getByText('Esperando aprovação')).toBeVisible();
  await biasPhone.getByRole('link', { name: /^Som/ }).click();
  await biasPhone.getByRole('button', { name: 'Vai ganhar: Pecadores', exact: true }).click();
  await biasPhone.getByRole('button', { name: 'Torcida: Pecadores', exact: true }).click();
  await biasPhone.goBack();
  await expect(biasPhone.getByRole('button', { name: 'Ver só as 23 que faltam' })).toBeVisible();

  const row = ({ email }: { email: string }) => page.getByRole('option', { name: email });
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await comeBack(page);
  await page.getByRole('button', { name: 'Idioma, tema e conta' }).click();
  await page.getByRole('menuitem', { name: 'Pessoas' }).click();
  await expect(page.getByRole('heading', { name: 'Pessoas' })).toBeVisible();
  await expect(async () => {
    // Saving the last pick takes a moment, and the list reads only once.
    await page.reload();
    await expect(row(bia)).toContainText('1 categoria preenchida', { timeout: 3000 });
  }).toPass();
  await row(bia).click();
  await row(caio).click();
  await tap('Aprovar (2)');
  await finished(page);
  await expect(row(bia)).toBeHidden();
  expect([await hasCard(page, biaId), await hasCard(page, caioId)]).toEqual([true, true]);
  await says(biasPhone, 'Sua entrada foi aprovada');

  await page.getByRole('tab', { name: 'Aprovadas' }).click();
  await row(bia).click();
  await tap('Bloquear');
  await page.getByRole('dialog', { name: 'Bloquear Bia?' }).getByRole('button', { name: 'Bloquear' }).click();
  await finished(page);
  await expect(row(bia)).toBeHidden();
  expect([await hasCard(page, biaId), await hasCard(page, caioId)]).toEqual([false, true]);
  await says(biasPhone, 'Você não participa com as outras pessoas');
  await expect(biasPhone.getByRole('button', { name: 'Ver só as 23 que faltam' })).toBeVisible();

  await page.getByRole('tab', { name: 'Bloqueadas' }).click();
  await row(bia).click();
  await tap('Desbloquear (1)');
  await finished(page);
  await expect(row(bia)).toBeHidden();
  expect(await hasCard(page, biaId)).toBe(true);
});

/** The server answered. The list itself does not tell, because it also hides behind the open dialog. */
const finished = (page: Page) => expect(page.getByText('Pronto', { exact: true })).toBeVisible(slowly);

/** The phone asks again when the person comes back to the app. */
async function says(phone: Page, text: string): Promise<void> {
  await comeBack(phone);
  await expect(phone.getByText(text)).toBeVisible();
}
