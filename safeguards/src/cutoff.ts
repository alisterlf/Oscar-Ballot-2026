import { decide, type BudgetIds, type BudgetMessage } from './decide.ts';

/** The copy runs once a day. This leaves room for one that takes long or is retried. */
const LATE_AFTER_HOURS = 36;

export interface Edition {
  id: string;
  /** Missing means on. */
  liveUpdates?: boolean;
  /** When the cutoff last turned live updates off. */
  liveUpdatesStoppedAt?: Date;
}

export interface Copy {
  name: string;
  finishedAt: Date;
}

/** What the cutoff needs from Google Cloud. */
export interface Cloud {
  billingIsOn(): Promise<boolean>;
  editions(): Promise<Edition[]>;
  copies(): Promise<Copy[]>;
  stopLiveUpdates(editionId: string, at: Date): Promise<void>;
  keepCopy(name: string): Promise<void>;
  cutBilling(): Promise<void>;
}

export interface Options {
  budgets: BudgetIds;
  /** When false, it only says what it would do. */
  armed: boolean;
  now: Date;
  log(line: string): void;
}

/** Runs every step even if an earlier one fails, and throws at the end if any did. */
export async function handleBudgetMessage(message: BudgetMessage, cloud: Cloud, options: Options) {
  const isTest = message.attributes?.['dryRun'] === 'true';
  cloud = withLog(cloud, options.log, isTest || !options.armed);

  const decision = decide(message, options.budgets, options.now);
  options.log(decision.why);

  const problems: Error[] = [];
  const attempt = (work: Promise<void>) => work.catch((problem) => void problems.push(problem));

  if (decision.step !== 'nothing') {
    await attempt(stopLiveUpdates(decision.periodStart, cloud, options));
  }
  let billingIsOn = true;
  await attempt(cloud.billingIsOn().then((isOn) => void (billingIsOn = isOn)));
  if (billingIsOn && decision.step === 'cut-billing') {
    await attempt(keepLastCopy(cloud));
    await attempt(cloud.cutBilling());
  } else if (billingIsOn) {
    await attempt(checkLastCopy(cloud, options));
  }
  if (problems.length) throw new Error(problems.map((problem) => problem.message).join('. '));
}

/** Once per budget period, so the Admin can turn them back on. */
async function stopLiveUpdates(periodStart: Date, cloud: Cloud, { now }: Options) {
  for (const { id, liveUpdatesStoppedAt } of await cloud.editions()) {
    if (liveUpdatesStoppedAt && liveUpdatesStoppedAt >= periodStart) continue;
    await cloud.stopLiveUpdates(id, now);
  }
}

async function keepLastCopy(cloud: Cloud) {
  const last = await lastCopy(cloud);
  if (!last) throw new Error('There is no copy to keep');
  await cloud.keepCopy(last.name);
}

/** Budget messages come several times a day, so they also show when the copies stopped. */
async function checkLastCopy(cloud: Cloud, { now }: Options) {
  const last = await lastCopy(cloud);
  if (last && +now - +last.finishedAt <= LATE_AFTER_HOURS * 60 * 60 * 1000) return;
  throw new Error(`The daily copy is late. Last one: ${last?.finishedAt.toISOString() ?? 'none'}`);
}

async function lastCopy(cloud: Cloud): Promise<Copy | undefined> {
  return (await cloud.copies()).sort((a, b) => +b.finishedAt - +a.finishedAt)[0];
}

/** Says each change in the log and, in a dry run, does not make it. */
function withLog(cloud: Cloud, log: Options['log'], isDryRun: boolean): Cloud {
  const change = async (what: string, work: () => Promise<void>) => {
    if (isDryRun) return log(`Dry run, not done: ${what}`);
    await work();
    log(`Done: ${what}`);
  };
  return {
    billingIsOn: () => cloud.billingIsOn(),
    editions: () => cloud.editions(),
    copies: () => cloud.copies(),
    stopLiveUpdates: (id, at) => change(`turn live updates off in the ${id} Edition`, () => cloud.stopLiveUpdates(id, at)),
    keepCopy: (name) => change(`keep the copy ${name}`, () => cloud.keepCopy(name)),
    cutBilling: () => change('cut billing', () => cloud.cutBilling()),
  };
}
