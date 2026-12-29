import { execFileSync } from 'node:child_process';
import { expect, type Page, test } from '@playwright/test';
import { openDatabase } from '../../load/database';
import { createGroup, keepWhatIsSent, personIn, sendLink } from './groups';
import { join, makeAdmin, newPerson, saveBallot, slowly } from './people';

const database = openDatabase('demo-awards-ballot');
const read = async (path: string) => (await database.doc(`editions/2026/${path}`).get()).data();

/** The points of each person on the global Leaderboard, with only these people. */
async function pointsOf(...people: string[]): Promise<Record<string, number>> {
  return pointsIn('everyone', ...people);
}

async function pointsIn(leaderboard: string, ...people: string[]): Promise<Record<string, number>> {
  const { rows = [] } = (await read(`leaderboards/${leaderboard}`)) ?? {};
  return Object.fromEntries(
    rows.filter(({ person }: { person: string }) => people.includes(person)).map(({ person, points }: { person: string; points: number }) => [person, points]),
  );
}

async function choose(page: Page, category: RegExp, winner: string): Promise<void> {
  await page.getByRole('link', { name: category }).first().click();
  await page.getByRole('option', { name: winner }).click();
  await expect(page.getByRole('button', { name: 'Enviar já' })).toBeVisible();
}
const send = (page: Page) => page.getByRole('button', { name: 'Enviar já' }).click();
const tap = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** The owner's own command, to enter Winners before the Ceremony and erase them afterwards. */
const tryWinners = (step: 'start' | 'finish') =>
  execFileSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', 'load/try-winners.ts', 'demo-awards-ballot', '2026', step], {
    encoding: 'utf8',
    timeout: 15_000,
  });

// The tests after this one need the picks of 2026 open.
test.afterAll(async () => {
  if ('ceremonyBefore' in (await database.doc('editions/2026').get()).data()!) tryWinners('finish');
  await database.terminate();
});

// It closes the picks of 2026 and there is only one Admin, so nothing else runs at the same time.
test('the Admin and a Scorekeeper enter Winners at the same time, and everything is counted', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const [admin, bia, caio] = [newPerson('Admin'), newPerson('Bia'), newPerson('Caio')];
  const [biasPhone, caiosPhone] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  await join(page, admin);
  makeAdmin(admin);
  const [biaId, caioId] = [await join(biasPhone, bia), await join(caiosPhone, caio)];
  await saveBallot(page, '2026', biaId, { sound: 'sound-sinners', casting: 'casting-hamnet' });
  await saveBallot(page, '2026', caioId, { sound: 'sound-sinners', casting: 'casting-sinners' });

  const row = ({ email }: { email: string }) => page.getByRole('option', { name: email });
  const finished = () => expect(page.getByText('Pronto', { exact: true })).toBeVisible(slowly);
  await page.goto('/admin/people');
  await row(bia).click();
  await row(caio).click();
  await tap(page, 'Aprovar (2)');
  await finished();
  await page.getByRole('tab', { name: 'Aprovadas' }).click();
  await row(bia).click();
  await tap(page, 'Tornar ajudante');
  await finished();
  await expect(row(bia)).toContainText('Ajudante');

  // While people can still pick, nobody can enter a Winner.
  await page.goto('/admin/winners');
  await expect(page.getByText('depois que os palpites fecharem')).toBeVisible();
  // Nothing to erase yet, so it refuses.
  expect(() => tryWinners('finish')).toThrow();
  tryWinners('start');
  for (const phone of [page, biasPhone]) await phone.goto('/admin/winners');
  await Promise.all([choose(page, /^Som/, 'Pecadores'), choose(biasPhone, /^Elenco/, 'Hamnet')]);
  await Promise.all([send(page), send(biasPhone)]);
  for (const phone of [page, biasPhone]) await expect(phone.getByText('2/24')).toBeVisible(slowly);
  await expect.poll(() => pointsOf(biaId, caioId), slowly).toEqual({ [biaId]: 2, [caioId]: 1 });
  expect(await read(`places/${caioId}`)).toMatchObject({ person: caioId, points: 1, placeBefore: expect.any(Number) });

  await test.step('a correction that goes out by itself, and a tie', async () => {
    await choose(page, /^Elenco/, 'Pecadores');
    await expect.poll(() => pointsOf(biaId, caioId), slowly).toEqual({ [biaId]: 1, [caioId]: 2 });
    expect((await read('leaderboards/everyone'))!['latest']).toMatchObject({ winners: ['casting-sinners'], replaced: ['casting-hamnet'] });
    await page
      .getByRole('link', { name: /^Elenco/ })
      .first()
      .click();
    await tap(page, 'É empate');
    await page.getByRole('option', { name: 'Hamnet' }).click();
    await send(page);
    await expect.poll(() => pointsOf(biaId, caioId), slowly).toEqual({ [biaId]: 2, [caioId]: 2 });
  });

  await test.step('a Winner that is taken back', async () => {
    await page
      .getByRole('link', { name: /^Elenco/ })
      .first()
      .click();
    await tap(page, 'Retirar o vencedor');
    await send(page);
    await expect.poll(() => pointsOf(biaId, caioId), slowly).toEqual({ [biaId]: 1, [caioId]: 1 });
  });

  let family = '';
  await test.step('a Group made during the Ceremony has its own Leaderboard, and gets whoever joins', async () => {
    await keepWhatIsSent(biasPhone);
    await createGroup(biasPhone, 'Família');
    family = (await database.collection('groups').where('members', 'array-contains', biaId).get()).docs[0]!.id;
    expect(await pointsIn(family, biaId, caioId)).toEqual({ [biaId]: 1 });
    await caiosPhone.goto(await sendLink(biasPhone));
    await caiosPhone.getByRole('button', { name: 'Entrar no grupo' }).click(slowly);
    await expect(personIn(caiosPhone, 'Caio (você)')).toBeVisible(slowly);
    expect(await pointsIn(family, biaId, caioId)).toEqual({ [biaId]: 1, [caioId]: 1 });
  });

  await test.step('live updates off', async () => {
    await page.getByRole('switch', { name: 'Atualização ao vivo' }).click();
    await expect(page.getByText('Desligada')).toBeVisible();
    expect((await database.doc('editions/2026').get()).get('liveUpdates')).toBe(false);
  });

  await test.step('a removed Scorekeeper is refused at once, on a phone that did not hear about it', async () => {
    await biasPhone.goto('/admin/winners');
    await expect(biasPhone.getByText('1/24')).toBeVisible(slowly);
    await page.goto('/admin/people');
    await page.getByRole('tab', { name: 'Aprovadas' }).click();
    await row(bia).click();
    await tap(page, 'Remover ajudante');
    await finished();
    await choose(biasPhone, /^Montagem/, 'F1');
    await send(biasPhone);
    await expect(biasPhone.getByText('você não pode mais lançar vencedores')).toBeVisible(slowly);
    await expect(biasPhone.getByText('1/24')).toBeVisible();
  });

  await test.step('someone who is blocked, and someone who erases the account, leave the Leaderboard', async () => {
    await page.reload();
    await page.getByRole('tab', { name: 'Aprovadas' }).click();
    await row(caio).click();
    await tap(page, 'Bloquear');
    await page.getByRole('dialog').getByRole('button', { name: 'Bloquear' }).click();
    await finished();
    for (const leaderboard of ['everyone', family]) expect(await pointsIn(leaderboard, biaId, caioId)).toEqual({ [biaId]: 1 });
    expect(await read(`places/${caioId}`)).toBeUndefined();

    await biasPhone.goto('/');
    await biasPhone.getByRole('button', { name: 'Idioma, tema e conta' }).click();
    await biasPhone.getByRole('menuitem', { name: 'Apagar minha conta' }).click();
    await biasPhone.getByRole('dialog').getByRole('button', { name: 'Apagar minha conta' }).click();
    await expect(biasPhone.getByText('Sua conta foi apagada.')).toBeVisible(slowly);
    expect(await pointsOf(biaId, caioId)).toEqual({});
    // Nobody else was in the Group.
    expect(await read(`leaderboards/${family}`)).toBeUndefined();
    expect(await read(`places/${biaId}`)).toBeUndefined();
  });

  await test.step('the owner erases the Winners, and picks are open again', async () => {
    expect(tryWinners('finish')).toContain('2040-01-16T23:00:00.000Z');
    expect(Object.keys((await database.doc('editions/2026').get()).data()!)).not.toContain('announcements');
    for (const part of ['leaderboards/everyone', 'counts/latest']) expect(await read(part)).toBeUndefined();
  });
});
