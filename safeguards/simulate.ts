// Sends the real cutoff a made-up budget message: npm run simulate -- <spent> [monthly]
// It is marked as a test, so the cutoff only says what it would do, even when armed.
import { execSync } from 'node:child_process';

const PROJECT = 'alister-ballot-backup';
const gcloud = (command: string) => execSync(`gcloud ${command}`, { encoding: 'utf8' }).trim();

const costAmount = Number(process.argv[2]);
const isMonthly = process.argv[3] === 'monthly';
if (!Number.isFinite(costAmount)) throw new Error('Say how much was spent, in reais');

const service = JSON.parse(gcloud(`run services describe spending-cutoff --project ${PROJECT} --region southamerica-east1 --format json`));
const settings: { name: string; value: string }[] = service.spec.template.spec.containers[0].env;
const idName = isMonthly ? 'MONTHLY_BUDGET_ID' : 'TOTAL_BUDGET_ID';
const budgetId = settings.find(({ name }) => name === idName)!.value;

const data = isMonthly ? { costAmount, budgetAmount: 5.6, costIntervalStart: '2027-04-01T07:00:00Z' } : { costAmount, budgetAmount: 56, costIntervalStart: '2026-12-29T08:00:00Z' };

const response = await fetch(`https://pubsub.googleapis.com/v1/projects/${PROJECT}/topics/budget-alerts:publish`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${gcloud('auth print-access-token')}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    messages: [
      {
        attributes: { budgetId, dryRun: 'true' },
        data: Buffer.from(JSON.stringify(data)).toString('base64'),
      },
    ],
  }),
});
console.log(response.ok ? 'Sent' : await response.text());
