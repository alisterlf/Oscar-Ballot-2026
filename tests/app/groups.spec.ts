import { expect, test } from '@playwright/test';
import { createGroup, keepWhatIsSent, personIn, sendLink } from './groups';
import { approve, join, newPerson, slowly } from './people';

test('friends enter a Group by its link, an old link stops at once, and the Group passes on', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const newPhone = async () => (await browser.newContext()).newPage();
  const [biasPhone, caiosPhone] = [await newPhone(), await newPhone()];
  for (const phone of [page, biasPhone]) await keepWhatIsSent(phone);
  await approve(page, await join(page, newPerson('Ana')), 'Ana');
  await approve(page, await join(biasPhone, newPerson('Bia')), 'Bia');
  await approve(page, await join(caiosPhone, newPerson('Caio')), 'Caio');

  await createGroup(page, 'Família');
  await expect(personIn(page, 'Ana (você)')).toContainText('0 de 24 categorias · Cuida do grupo');
  const first = await sendLink(page);

  await biasPhone.goto(first);
  await expect(biasPhone.getByText('Quem cuida do grupo: Ana')).toBeVisible(slowly);
  await biasPhone.getByRole('button', { name: 'Entrar no grupo' }).click();
  await expect(personIn(biasPhone, 'Bia (você)')).toBeVisible(slowly);
  await expect(personIn(biasPhone, 'Ana')).toContainText('Cuida do grupo');
  await expect(biasPhone.getByRole('button', { name: 'Mandar link' })).toBeHidden();

  await page.getByRole('button', { name: 'Opções do grupo' }).click();
  await page.getByRole('menuitem', { name: 'Trocar o link' }).click();
  await page.getByRole('button', { name: 'Trocar o link' }).click();
  await expect(page.getByText('Link trocado.')).toBeVisible(slowly);
  const second = await sendLink(page);
  await caiosPhone.goto(first);
  await expect(caiosPhone.getByText('Este convite não funciona mais.')).toBeVisible(slowly);
  await caiosPhone.goto(second);
  await caiosPhone.getByRole('button', { name: 'Entrar no grupo' }).click(slowly);
  await expect(caiosPhone.getByRole('listitem')).toHaveCount(3, slowly);

  // The server only knows once the message closes, 8 seconds later. Caio comes back, because the link still works.
  await page.reload();
  await page.getByRole('button', { name: 'Tirar Caio do grupo' }).click(slowly);
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await caiosPhone.reload();
  await expect(caiosPhone.getByRole('listitem')).toHaveCount(3, slowly);
  await expect(page.getByText('Você tirou Caio do grupo')).toBeHidden(slowly);
  await expect(async () => {
    await caiosPhone.reload();
    await expect(caiosPhone.getByText('Este grupo não existe mais, ou você não está nele.')).toBeVisible({ timeout: 3000 });
  }).toPass();
  await caiosPhone.goto(second);
  await caiosPhone.getByRole('button', { name: 'Entrar no grupo' }).click(slowly);
  await expect(caiosPhone.getByRole('listitem')).toHaveCount(3, slowly);

  // Bia has been in it longer than Caio.
  await page.getByRole('button', { name: 'Idioma, tema e conta' }).click();
  await page.getByRole('menuitem', { name: 'Apagar minha conta' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar minha conta' }).click();
  await expect(page.getByText('Sua conta foi apagada.', { exact: true })).toBeVisible(slowly);
  await biasPhone.reload();
  await expect(personIn(biasPhone, 'Bia (você)')).toContainText('Cuida do grupo', slowly);
  await expect(biasPhone.getByRole('listitem')).toHaveCount(2);
  const third = await sendLink(biasPhone);
  expect(new Set([first, second, third]).size).toBe(3);
  await caiosPhone.goto(second);
  await expect(caiosPhone.getByText('Este convite não funciona mais.')).toBeVisible(slowly);

  await caiosPhone.goto('/groups');
  await caiosPhone.getByRole('link', { name: 'Família' }).click();
  await caiosPhone.getByRole('button', { name: 'Opções do grupo' }).click();
  await caiosPhone.getByRole('menuitem', { name: 'Sair do grupo' }).click();
  await caiosPhone.getByRole('button', { name: 'Sair do grupo' }).click();
  await expect(caiosPhone.getByText('Você ainda não está em nenhum grupo.')).toBeVisible(slowly);

  // Without a connection it does not say that there are none.
  await biasPhone.goto('/groups');
  await expect(biasPhone.getByRole('link', { name: 'Família' })).toBeVisible(slowly);
  await biasPhone.getByRole('link', { name: 'Cartela' }).click();
  await biasPhone.context().setOffline(true);
  await biasPhone.getByRole('link', { name: 'Grupos' }).click();
  await expect(biasPhone.getByText('Não deu para confirmar.')).toBeVisible(slowly);
  await biasPhone.context().setOffline(false);
  await expect(async () => {
    await biasPhone.getByRole('button', { name: 'Tentar de novo' }).click({ timeout: 1000 });
    await expect(biasPhone.getByRole('link', { name: 'Família' })).toBeVisible({ timeout: 3000 });
  }).toPass();
});
