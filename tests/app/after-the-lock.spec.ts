import { expect, type Page, test } from '@playwright/test';
import { approve, join, makeTrial, newPerson, runCheck, slowly } from './people';

/** Picks in the open Category, and waits until the database has the last one, because the screen shows it before that. */
async function pick(page: Page, ...names: string[]): Promise<void> {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  for (const name of names) await button(name).click();
  await expect(async () => {
    await page.reload();
    await expect(button(names.at(-1)!)).toHaveAttribute('aria-pressed', 'true', { timeout: 2000 });
  }).toPass();
}

// It moves the Lock of the made-up Edition, so nothing else can use that one.
test('after the Lock, Approved Users open, compare and count the Ballots, and a Pending User does not', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const newPhone = async () => (await browser.newContext()).newPage();
  const [biasPhone, caiosPhone] = [await newPhone(), await newPhone()];
  const [anaId, biaId] = [await join(page, newPerson('Ana')), await join(biasPhone, newPerson('Bia'))];
  const caioId = await join(caiosPhone, newPerson('Caio'));
  await approve(page, anaId, 'Ana');
  await approve(page, biaId, 'Bia');

  makeTrial(30);
  for (const phone of [page, biasPhone, caiosPhone]) await phone.goto('/category/sound?edition=trial');
  await pick(page, 'Vai ganhar: Pecadores', 'Torcida: Sirât');
  await pick(biasPhone, 'Vai ganhar: Pecadores', 'Torcida: Pecadores');
  await pick(caiosPhone, 'Vai ganhar: Pecadores');

  const refused = 'Você não pode ver esta cartela agora.';
  await page.goto(`/ballots/${biaId}`);
  await expect(page.getByText(refused)).toBeVisible();
  expect(await runCheck(page)).toBe(true);

  makeTrial(-1);
  await page.goto('/category/sound');
  await expect(page.getByText('Os totais de todo mundo aparecem aqui em alguns minutos.')).toBeVisible();
  expect(await runCheck(page)).toBe(true);
  // Google can ask twice.
  expect(await runCheck(page)).toBe(true);
  await page.reload();
  await expect(page.getByText('Escolhas de 2 pessoas')).toBeVisible();
  const sinners = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Pecadores' }) });
  await expect(sinners).toContainText('2 palpites');
  await expect(sinners).toContainText('1 torcida');

  await page.getByRole('link', { name: 'Pronto' }).click();
  await expect(page.getByText('Edição de teste.')).toBeVisible();
  await page.getByRole('link', { name: 'Ver as cartelas dos outros' }).click();
  await page.locator(`a[href="/ballots/${biaId}"]`).click();
  await expect(page.getByRole('heading', { name: 'Cartela de Bia' })).toBeVisible();
  await page.getByRole('button', { name: 'Comparar com a minha' }).click();
  await expect(page.getByText('Mesmo palpite em 1 de 24')).toBeVisible();
  await expect(page.getByText('Mesma torcida em 0 de 24')).toBeVisible();

  // Caio is a Pending User: nobody sees his Ballot, and he sees nobody's.
  await page.goto(`/ballots/${caioId}`);
  await expect(page.getByText(refused)).toBeVisible();
  await caiosPhone.goto(`/ballots/${biaId}`);
  await expect(caiosPhone.getByText(refused)).toBeVisible();
  await caiosPhone.goto('/');
  await expect(caiosPhone.getByText('Palpites fechados')).toBeVisible(slowly);
  await expect(caiosPhone.getByRole('link', { name: 'Ver as cartelas dos outros' })).toBeHidden();
});
