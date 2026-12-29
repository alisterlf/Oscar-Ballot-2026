// Sends one test reminder to one phone, for https://github.com/alisterlf/awards-ballot/issues/22.
//
//   node tools/send-push-test.mjs                    lists the phones, numbered
//   node tools/send-push-test.mjs 2                  sends to phone 2
//   node tools/send-push-test.mjs 2 --wait 20        sends in 20 seconds, to give time to close the app
//   node tools/send-push-test.mjs 2 --tap openWindow uses another way to open the page after a tap
//
// It signs in as whoever is signed in to gcloud. It never prints a phone's id, and only knows the test
// project. The text is in the language of the person's Profile, as the real reminders will be.
import { execSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const PROJECT = 'alister-ballot-test';
const TEXTS = {
  'pt-BR': (n) => ({ title: `Aviso de teste ${n}`, body: 'Os palpites fecham em 2 horas. Toque para abrir.' }),
  'en-US': (n) => ({ title: `Test reminder ${n}`, body: 'Picks close in 2 hours. Tap to open.' }),
};

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { wait: { type: 'string', default: '0' }, tap: { type: 'string', default: 'navigateLastFocusedOrOpen' }, phone: { type: 'string' }, language: { type: 'string' } },
});

const token = execSync(`${process.platform === 'win32' ? 'gcloud.cmd' : 'gcloud'} auth print-access-token`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

async function google(url, body) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'x-goog-user-project': PROJECT, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(`${response.status} ${JSON.stringify(answer.error?.details ?? answer.error ?? answer)}`);
  return answer;
}

/** Every phone in the test database, oldest first, with its person's name and language. */
async function readPhones() {
  const database = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  const rows = await google(`${database}:runQuery`, { structuredQuery: { from: [{ collectionId: 'phones', allDescendants: true }] } });
  const phones = await Promise.all(
    rows
      .filter(({ document }) => document)
      .map(async ({ document }) => {
        const [, path, id] = document.name.match(/documents\/(users\/[^/]+)\/phones\/(.+)$/);
        const { fields } = await google(`${database}/${path}`);
        return {
          id,
          name: fields.displayName.stringValue,
          language: fields.language.stringValue,
          browser: document.fields.browser.stringValue,
          savedAt: document.fields.savedAt.timestampValue,
        };
      }),
  );
  return phones.sort((a, b) => a.savedAt.localeCompare(b.savedAt));
}

const kindOf = (browser) => (/iPhone/.test(browser) ? 'iPhone' : /Android/.test(browser) ? 'Android' : 'computer');

// --phone and --language skip the database, to try this out before anybody signs in.
const phones = values.phone ? [{ id: values.phone, name: '(given by hand)', language: values.language ?? 'pt-BR', browser: '', savedAt: '' }] : await readPhones();
const chosen = values.phone ? 1 : Number(positionals[0]);
if (!chosen) {
  phones.forEach(({ name, language, browser, savedAt }, index) => console.log(`${index + 1}. ${kindOf(browser)}, ${name}, ${language}, saved ${savedAt}\n   ${browser}`));
  if (!phones.length) console.log('No phones yet.');
} else {
  const phone = phones[chosen - 1];
  if (!phone) throw new Error(`There is no phone ${chosen}`);
  await new Promise((done) => setTimeout(done, Number(values.wait) * 1000));
  // A new number every time, so that a reminder shown twice is easy to tell from two reminders.
  const number = new Date().toLocaleTimeString('pt-BR', { hour12: false }).replaceAll(':', '');
  await google(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
    message: {
      fid: phone.id,
      webpush: {
        headers: { TTL: '600', Urgency: 'high' },
        notification: {
          ...TEXTS[phone.language](number),
          lang: phone.language,
          icon: '/icons/icon-192.png',
          // Angular's service worker reads this. It ignores Firebase's own link.
          data: { onActionClick: { default: { operation: values.tap, url: `/push-test?message=${number}` } } },
        },
      },
    },
  });
  console.log(`Sent ${number} to ${kindOf(phone.browser)} (${phone.name}) in ${phone.language}, ${values.tap}, at ${new Date().toLocaleTimeString('pt-BR')}`);
}
