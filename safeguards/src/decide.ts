// Parts of a budget. Of the US$10 one, these are US$5 and US$8.
const STOP_LIVE_UPDATES_AT = 0.5;
const CUT_BILLING_AT = 0.8;

/** Midnight in California, where Google's billing days start. */
const MONTHLY_BUDGET_STARTS = new Date('2027-04-01T00:00:00-07:00');

export interface BudgetMessage {
  attributes?: Record<string, string>;
  /** Base64, as Pub/Sub delivers it. */
  data?: string;
}

export interface BudgetIds {
  total: string;
  monthly: string;
}

/** `why` is for the log. */
export type Decision = { step: 'nothing'; why: string } | { step: 'stop-live-updates' | 'cut-billing'; why: string; periodStart: Date };

export function decide(message: BudgetMessage, budgets: BudgetIds, now: Date): Decision {
  const budgetId = message.attributes?.['budgetId'];
  if (budgetId !== budgets.total && budgetId !== budgets.monthly) {
    return { step: 'nothing', why: 'Ignored a message about another budget' };
  }

  const { cost, budget, periodStart } = read(message);
  const inUse = budgetId === budgets.total ? now < MONTHLY_BUDGET_STARTS : periodStart >= MONTHLY_BUDGET_STARTS;
  if (!inUse) return { step: 'nothing', why: 'Ignored a budget that is not in use on this date' };

  const spent = `${cost} of ${budget} spent`;
  if (cents(cost) >= cents(budget * CUT_BILLING_AT)) {
    return { step: 'cut-billing', why: `${spent}: cut billing`, periodStart };
  }
  if (cents(cost) >= cents(budget * STOP_LIVE_UPDATES_AT)) {
    return { step: 'stop-live-updates', why: `${spent}: stop live updates`, periodStart };
  }
  return { step: 'nothing', why: `${spent}: nothing to do` };
}

function read(message: BudgetMessage) {
  const text = Buffer.from(message.data ?? '', 'base64').toString();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Cannot read this budget message: ${text}`);
  }
  const { costAmount: cost, budgetAmount: budget } = data;
  const periodStart = new Date(data.costIntervalStart);
  if (!Number.isFinite(cost) || !(budget > 0) || isNaN(periodStart.getTime())) {
    throw new Error(`Cannot read this budget message: ${text}`);
  }
  return { cost, budget, periodStart };
}

/** Whole cents, because 44.8 / 56 is not quite 0.8 to a computer. */
function cents(amount: number) {
  return Math.round(amount * 100);
}
