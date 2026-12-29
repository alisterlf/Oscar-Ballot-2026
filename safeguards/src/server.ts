import { createServer } from 'node:http';
import { json } from 'node:stream/consumers';
import { handleBudgetMessage } from './cutoff.ts';
import type { BudgetMessage } from './decide.ts';
import { googleCloud } from './google-cloud.ts';

const cloud = googleCloud(setting('PROJECT'), setting('BUCKET'));
const budgets = { total: setting('TOTAL_BUDGET_ID'), monthly: setting('MONTHLY_BUDGET_ID') };
const armed = process.env['ARMED'] === 'true';

// Cloud Run lets in only the identity that Pub/Sub delivers with.
createServer(async (request, response) => {
  try {
    const { message } = (await json(request)) as { message: BudgetMessage };
    await handleBudgetMessage(message, cloud, { budgets, armed, now: new Date(), log });
    response.writeHead(204).end();
  } catch (problem) {
    log(problem instanceof Error ? problem.message : String(problem), 'ERROR');
    // Pub/Sub sends the message again after an error.
    response.writeHead(500).end();
  }
}).listen(Number(process.env['PORT'] ?? 8080));

log(armed ? 'Armed: it will cut billing' : 'Dry run: it changes nothing');

function log(message: string, severity = 'INFO') {
  console.log(JSON.stringify({ severity, message }));
}

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing setting ${name}`);
  return value;
}
