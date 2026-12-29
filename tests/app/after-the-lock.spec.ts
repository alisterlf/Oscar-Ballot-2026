import { expect, type Page, test } from '@playwright/test';
import { approve, eraseTrial, hasBallot, hasCard, hasProfile, join, makeTrial, newPerson, runCheck, saveBallot, slowly } from './people';

/** Picks in the open Category until the database has it. The screen shows it before that, and a reload can cut the saving short. */
async function pick(page: Page, name: string): Promise<void> {
  const button = page.getByRole('button', { name, exact: true });
  await expect(async () => {
    if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
    await page.waitForTimeout(500);
    await page.reload();
    await expect(button).toHaveAttribute('aria-pressed', 'true', { timeout: 3000 });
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
  for (const phone of [page, biasPhone, caiosPhone]) await pick(phone, 'Vai ganhar: Pecadores');
  await pick(page, 'Torcida: Sirât');
  await pick(biasPhone, 'Torcida: Pecadores');

  const refused = 'Você não pode ver esta cartela agora.';
  await page.goto(`/ballots/${biaId}`);
  await expect(page.getByText(refused)).toBeVisible();
  expect(await runCheck(page)).toBe(true);

  makeTrial(-1);
  await page.goto('/category/sound');
  await expect(page.getByText('Os totais de todo mundo aparecem aqui em alguns minutos.')).toBeVisible();
  // Google can ask twice, even at the same time.
  expect(await Promise.all([runCheck(page), runCheck(page)])).toEqual([true, true]);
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

  // The only command that erases. It takes the made-up Edition, and nothing else.
  await saveBallot(page, '2026', anaId);
  eraseTrial();
  expect([await hasBallot(page, 'trial', anaId), await hasBallot(page, '2026', anaId)]).toEqual([false, true]);
  expect([await hasProfile(page, anaId), await hasCard(page, biaId)]).toEqual([true, true]);
  await page.goto('/nominees/trial');
  await expect(page.getByText('A lista desta edição ainda não foi carregada.')).toBeVisible();
  await page.goto('/nominees/2026');
  await expect(page.getByText('24 categorias, 125 indicados, 50 filmes')).toBeVisible();
});
