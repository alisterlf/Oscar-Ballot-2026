import type { Cloud } from './cutoff.ts';

const TOKEN_URL = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';

/** Google Cloud, as the identity the service runs with. */
export function googleCloud(project: string, bucket: string): Cloud {
  const billing = `https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`;
  const editions = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/editions`;
  const objects = `https://storage.googleapis.com/storage/v1/b/${bucket}/o`;

  return {
    async billingIsOn() {
      return (await call('GET', billing)).billingEnabled === true;
    },

    async cutBilling() {
      await call('PUT', billing, { billingAccountName: '' });
    },

    async editions() {
      const { documents = [] } = await call('GET', `${editions}?pageSize=100`);
      return documents.map(({ name, fields = {} }: any) => ({
        id: name.split('/').at(-1),
        liveUpdates: fields.liveUpdates?.booleanValue,
        liveUpdatesStoppedAt: fields.liveUpdatesStoppedAt && new Date(fields.liveUpdatesStoppedAt.timestampValue),
      }));
    },

    async stopLiveUpdates(id, at) {
      const query = new URLSearchParams([
        ['updateMask.fieldPaths', 'liveUpdates'],
        ['updateMask.fieldPaths', 'liveUpdatesStoppedAt'],
        ['currentDocument.exists', 'true'],
      ]);
      await call('PATCH', `${editions}/${id}?${query}`, {
        fields: {
          liveUpdates: { booleanValue: false },
          liveUpdatesStoppedAt: { timestampValue: at.toISOString() },
        },
      });
    },

    async copies() {
      // Firestore writes this file last, so only finished copies have it.
      const query = new URLSearchParams({ matchGlob: '20*/*.overall_export_metadata' });
      const { items = [] } = await call('GET', `${objects}?${query}`);
      return items.map(({ name, timeCreated }: any) => ({
        name: name.split('/')[0],
        finishedAt: new Date(timeCreated),
      }));
    },

    async keepCopy(name) {
      const query = new URLSearchParams({ prefix: `${name}/` });
      const { items = [] } = await call('GET', `${objects}?${query}`);
      for (const { name: file } of items) {
        const from = encodeURIComponent(file);
        const to = encodeURIComponent(`kept/${file}`);
        // Never written twice, because that would restart its 30 days.
        const url = `${objects}/${from}/rewriteTo/b/${bucket}/o/${to}?ifGenerationMatch=0`;
        const result = await call('POST', url, {}, { accept: 412 });
        if (result && !result.done) throw new Error(`${file} was not copied whole`);
      }
    },
  };
}

/** Calls a Google API. Returns nothing if it answers with the accepted error. */
async function call(method: string, url: string, body?: object, { accept = 0 } = {}): Promise<any> {
  const response = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === accept) return undefined;
  if (!response.ok) {
    throw new Error(`${method} ${url} answered ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

async function token(): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    headers: { 'Metadata-Flavor': 'Google' },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`No identity from Google: ${response.status}`);
  return (await response.json()).access_token;
}
