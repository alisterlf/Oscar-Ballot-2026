import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide } from '../src/decide.ts';

const BUDGETS = { total: 'total-budget', monthly: 'monthly-budget' };
const JANUARY = new Date('2027-01-20T12:00:00Z');

/** A message in the format Google documents, about the R$56 budget. */
function message(data: object, budgetId = BUDGETS.total) {
  return {
    attributes: { billingAccountId: '000000-000000-000000', budgetId, schemaVersion: '1.0' },
    data: Buffer.from(
      JSON.stringify({
        budgetDisplayName: 'Awards Ballot',
        costAmount: 0,
        costIntervalStart: '2026-12-29T08:00:00Z',
        budgetAmount: 56,
        budgetAmountType: 'SPECIFIED_AMOUNT',
        currencyCode: 'BRL',
        ...data,
      }),
    ).toString('base64'),
  };
}

test('spending under half of the budget changes nothing', () => {
  assert.equal(decide(message({ costAmount: 27.99 }), BUDGETS, JANUARY).step, 'nothing');
});

test('half of the budget, about US$5, stops live updates', () => {
  assert.equal(decide(message({ costAmount: 28 }), BUDGETS, JANUARY).step, 'stop-live-updates');
  assert.equal(decide(message({ costAmount: 44.79 }), BUDGETS, JANUARY).step, 'stop-live-updates');
});

test('80% of the budget, about US$8, cuts billing', () => {
  assert.equal(decide(message({ costAmount: 44.8 }), BUDGETS, JANUARY).step, 'cut-billing');
  assert.equal(decide(message({ costAmount: 300 }), BUDGETS, JANUARY).step, 'cut-billing');
});

test('a message about any other budget changes nothing', () => {
  assert.equal(decide(message({ costAmount: 300 }, 'another'), BUDGETS, JANUARY).step, 'nothing');
  const { data } = message({ costAmount: 300 });
  assert.equal(decide({ data }, BUDGETS, JANUARY).step, 'nothing');
});

test('a message it cannot read is an error, and never a cut', () => {
  const broken = [
    { costAmount: '300' },
    { costAmount: undefined },
    { costAmount: 300, budgetAmount: 0 },
    { costAmount: 300, budgetAmount: undefined },
    { costAmount: 300, costIntervalStart: 'soon' },
  ];
  for (const data of broken) {
    assert.throws(() => decide(message(data), BUDGETS, JANUARY), /budget message/);
  }
  const attributes = { budgetId: BUDGETS.total };
  assert.throws(() => decide({ attributes }, BUDGETS, JANUARY), /budget message/);
  assert.throws(() => decide({ attributes, data: 'bm90IGpzb24=' }, BUDGETS, JANUARY), /budget message/);
});

test('from April 1 the monthly budget takes over from the total one', () => {
  const total = message({ costAmount: 50 });
  assert.equal(decide(total, BUDGETS, new Date('2027-04-01T06:59:00Z')).step, 'cut-billing');
  assert.equal(decide(total, BUDGETS, new Date('2027-04-01T07:00:00Z')).step, 'nothing');

  // R$5.60 is about US$1, and 80% of it is R$4.48.
  const april = { budgetAmount: 5.6, costIntervalStart: '2027-04-01T07:00:00Z' };
  const inApril = new Date('2027-04-10T12:00:00Z');
  const monthly = (costAmount: number) => message({ ...april, costAmount }, BUDGETS.monthly);
  assert.equal(decide(monthly(2.79), BUDGETS, inApril).step, 'nothing');
  assert.equal(decide(monthly(2.8), BUDGETS, inApril).step, 'stop-live-updates');
  assert.equal(decide(monthly(4.48), BUDGETS, inApril).step, 'cut-billing');
});

test('the monthly budget changes nothing before April, or about months before it', () => {
  const month = (start: string) => message({ costAmount: 40, budgetAmount: 5.6, costIntervalStart: start }, BUDGETS.monthly);
  assert.equal(decide(month('2027-01-01T08:00:00Z'), BUDGETS, JANUARY).step, 'nothing');
  // Google can still be adding up March on the first days of April.
  const april = new Date('2027-04-02T12:00:00Z');
  assert.equal(decide(month('2027-03-01T08:00:00Z'), BUDGETS, april).step, 'nothing');
});
