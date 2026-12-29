import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleBudgetMessage, type Cloud, type Copy, type Edition } from '../src/cutoff.ts';

const NOW = new Date('2027-01-20T12:00:00Z');
const PERIOD_START = '2026-12-29T08:00:00Z';

/** The live project and the copies, in memory. */
class FakeCloud implements Cloud {
  billing = true;
  list: Edition[] = [{ id: '2026' }, { id: '2027' }];
  finished: Copy[] = [
    { name: '2027-01-18T23:30:00_1', finishedAt: new Date('2027-01-18T23:31:00Z') },
    { name: '2027-01-19T23:30:00_2', finishedAt: new Date('2027-01-19T23:31:00Z') },
  ];
  kept: string[] = [];
  /** Every change, in order. */
  changes: string[] = [];
  broken: (keyof Cloud)[] = [];

  async billingIsOn() {
    this.#fail('billingIsOn');
    return this.billing;
  }
  async editions() {
    this.#fail('editions');
    return structuredClone(this.list);
  }
  async copies() {
    this.#fail('copies');
    return structuredClone(this.finished);
  }
  async stopLiveUpdates(id: string, at: Date) {
    this.#fail('stopLiveUpdates');
    const edition = this.list.find((one) => one.id === id)!;
    edition.liveUpdates = false;
    edition.liveUpdatesStoppedAt = at;
    this.changes.push(`stop ${id}`);
  }
  async keepCopy(name: string) {
    this.#fail('keepCopy');
    this.kept.push(name);
    this.changes.push(`keep ${name}`);
  }
  async cutBilling() {
    this.#fail('cutBilling');
    this.billing = false;
    this.changes.push('cut');
  }
  #fail(call: keyof Cloud) {
    if (this.broken.includes(call)) throw new Error(`${call} is broken`);
  }
}

/** Handles a message saying this much of the R$56 was spent, and returns the log. */
async function spend(cloud: Cloud, costAmount: number, { armed = true, now = NOW, attributes = {}, data = {} } = {}) {
  const log: string[] = [];
  const message = {
    attributes: { budgetId: 'total', ...attributes },
    data: Buffer.from(JSON.stringify({ costAmount, budgetAmount: 56, costIntervalStart: PERIOD_START, ...data })).toString('base64'),
  };
  const budgets = { total: 'total', monthly: 'monthly' };
  await handleBudgetMessage(message, cloud, { budgets, armed, now, log: (line) => log.push(line) });
  return log.join('\n');
}

test('at US$5 live updates stop in every Edition, and billing stays on', async () => {
  const cloud = new FakeCloud();
  await spend(cloud, 30);
  assert.deepEqual(
    cloud.list.map((one) => one.liveUpdates),
    [false, false],
  );
  assert.equal(cloud.billing, true);
});

test('live updates the Admin turned back on stay on until the next budget period', async () => {
  const cloud = new FakeCloud();
  await spend(cloud, 30);
  cloud.list[1]!.liveUpdates = true;
  await spend(cloud, 31, { now: new Date('2027-01-20T18:00:00Z') });
  assert.equal(cloud.list[1]!.liveUpdates, true);

  cloud.finished = [{ name: '2027-04-19T23:30:00_9', finishedAt: new Date('2027-04-19T23:31:00Z') }];
  await spend(cloud, 3, {
    now: new Date('2027-04-20T12:00:00Z'),
    attributes: { budgetId: 'monthly' },
    data: { budgetAmount: 5.6, costIntervalStart: '2027-04-01T07:00:00Z' },
  });
  assert.equal(cloud.list[1]!.liveUpdates, false);
});

test('at US$8 live updates stop, the last copy is kept, and only then billing is cut', async () => {
  const cloud = new FakeCloud();
  await spend(cloud, 45);
  assert.deepEqual(cloud.changes, ['stop 2026', 'stop 2027', 'keep 2027-01-19T23:30:00_2', 'cut']);
});

test('once billing is off, later messages do not renew the kept copy', async () => {
  const cloud = new FakeCloud();
  await spend(cloud, 45);
  await spend(cloud, 46);
  assert.deepEqual(cloud.kept, ['2027-01-19T23:30:00_2']);
});

test('no failure before the cut prevents it, and each one is reported', async () => {
  for (const call of ['editions', 'stopLiveUpdates', 'billingIsOn', 'copies', 'keepCopy'] as const) {
    const cloud = new FakeCloud();
    cloud.broken = [call];
    await assert.rejects(spend(cloud, 45), new RegExp(`${call} is broken`));
    assert.equal(cloud.billing, false, `not cut when ${call} is broken`);
  }
});

test('billing is cut even when there is no copy to keep', async () => {
  const cloud = new FakeCloud();
  cloud.finished = [];
  await assert.rejects(spend(cloud, 45), /no copy to keep/);
  assert.equal(cloud.billing, false);
});

test('a cut that fails is reported, so that the message comes again', async () => {
  const cloud = new FakeCloud();
  cloud.broken = ['cutBilling'];
  await assert.rejects(spend(cloud, 45), /cutBilling is broken/);
});

test('until it is armed, it only says what it would do', async () => {
  const cloud = new FakeCloud();
  const log = await spend(cloud, 45, { armed: false });
  assert.deepEqual(cloud.changes, []);
  assert.match(log, /^Dry run, not done: turn live updates off in the 2027 Edition$/m);
  assert.match(log, /^Dry run, not done: keep the copy 2027-01-19T23:30:00_2$/m);
  assert.match(log, /^Dry run, not done: cut billing$/m);
});

test('a message marked as a test never changes anything, even when armed', async () => {
  const cloud = new FakeCloud();
  const log = await spend(cloud, 45, { attributes: { dryRun: 'true' } });
  assert.deepEqual(cloud.changes, []);
  assert.match(log, /^Dry run, not done: cut billing$/m);
});

test('the log says what each message meant and what changed', async () => {
  const cloud = new FakeCloud();
  assert.match(await spend(cloud, 2.5), /2\.5 of 56 spent: nothing to do/);
  const log = await spend(cloud, 45);
  assert.match(log, /45 of 56 spent: cut billing/);
  assert.match(log, /^Done: turn live updates off in the 2027 Edition$/m);
  assert.match(log, /^Done: keep the copy 2027-01-19T23:30:00_2$/m);
  assert.match(log, /^Done: cut billing$/m);
});

test('a daily copy more than 36 hours old is reported, whatever was spent', async () => {
  const cloud = new FakeCloud();
  await spend(cloud, 1, { now: new Date('2027-01-21T11:30:00Z') });
  await assert.rejects(spend(cloud, 1, { now: new Date('2027-01-21T11:32:00Z') }), /daily copy is late.*2027-01-19T23:31/);
  cloud.finished = [];
  await assert.rejects(spend(cloud, 1), /daily copy is late/);
});

test('a late copy is expected while billing is off', async () => {
  const cloud = new FakeCloud();
  cloud.billing = false;
  await spend(cloud, 45, { now: new Date('2027-01-25T12:00:00Z') });
});
