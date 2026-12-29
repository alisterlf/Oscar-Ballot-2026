import { expect, type Page, test } from '@playwright/test';
import { createGroup, keepWhatIsSent, personIn, sendLink } from './groups';
import { comeBack, hasCard, join, makeAdmin, newPerson, slowly } from './people';

// There is only one Admin, so this is one long test instead of several at the same time.
test('the Admin lets people in, shuts one out and lets them back in', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const [admin, bia, caio] = [newPerson('Admin'), newPerson('Bia'), newPerson('Caio')];
  const [biasPhone, caiosPhone] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];

  await keepWhatIsSent(page);
  await join(page, admin);
  makeAdmin(admin);
  await createGroup(page, 'Família');
  const link = await sendLink(page);

  await biasPhone.goto(link);
  await expect(biasPhone.getByText('Você recebeu um convite')).toBeVisible();
  const biaId = await join(biasPhone, bia, link, 'Convite guardado.');
  await expect(biasPhone.getByRole('heading', { name: 'Família' })).toBeVisible();
  await biasPhone.getByRole('link', { name: 'Ir para a cartela' }).click();
  await expect(biasPhone.getByText('Convite guardado: Família')).toBeVisible();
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
  await expect(row(bia)).toContainText('Convite: Família');
  await row(bia).click();
  await row(caio).click();
  await tap('Aprovar (2)');
  await finished(page);
  await expect(row(bia)).toBeHidden();
  expect([await hasCard(page, biaId), await hasCard(page, caioId)]).toEqual([true, true]);
  await says(biasPhone, 'Sua entrada foi aprovada');
  await biasPhone.getByRole('link', { name: 'Grupos' }).click();
  await biasPhone.getByRole('link', { name: 'Família' }).click();
  await expect(personIn(biasPhone, 'Bia (você)')).toContainText('1 de 24 categorias', slowly);
  await expect(biasPhone.getByRole('listitem')).toHaveCount(2);

  await page.getByRole('tab', { name: 'Aprovadas' }).click();
  await row(bia).click();
  await tap('Bloquear');
  // The question takes the focus, and gives it back.
  const question = page.getByRole('group', { name: 'Bloquear Bia?' });
  await expect(question.getByRole('button', { name: 'Bloquear' })).toBeFocused();
  await question.getByRole('button', { name: 'Cancelar' }).click();
  await expect(question).toBeHidden();
  await expect(page.getByRole('button', { name: 'Bloquear', exact: true })).toBeFocused();
  await tap('Bloquear');
  await question.getByRole('button', { name: 'Bloquear' }).click();
  await finished(page);
  await expect(row(bia)).toBeHidden();
  expect([await hasCard(page, biaId), await hasCard(page, caioId)]).toEqual([false, true]);
  await says(biasPhone, 'Este grupo não existe mais, ou você não está nele.');
  await biasPhone.goto('/');
  await expect(biasPhone.getByText('Você não participa com as outras pessoas')).toBeVisible();
  await expect(biasPhone.getByRole('button', { name: 'Ver só as 23 que faltam' })).toBeVisible();

  await page.getByRole('tab', { name: 'Bloqueadas' }).click();
  await row(bia).click();
  await tap('Desbloquear (1)');
  await finished(page);
  await expect(row(bia)).toBeHidden();
  expect(await hasCard(page, biaId)).toBe(true);

  // She is back, but not in the Group.
  await page.goto('/groups');
  await page.getByRole('link', { name: 'Família' }).click();
  await expect(personIn(page, 'Admin (você)')).toBeVisible(slowly);
  await expect(page.getByRole('listitem')).toHaveCount(1);
});

/** The server answered. */
const finished = (page: Page) => expect(page.getByText('Pronto', { exact: true })).toBeVisible(slowly);

/** The phone asks again when the person comes back to the app. */
async function says(phone: Page, text: string): Promise<void> {
  await comeBack(phone);
  await expect(phone.getByText(text)).toBeVisible();
}
