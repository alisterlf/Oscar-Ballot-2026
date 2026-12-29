import { initializeApp } from 'firebase-admin/app';
import { eraseRestored } from './src/accounts/accounts.ts';
import { backupBucket, DELETED_ACCOUNTS, googlePeople } from './src/accounts/google-people.ts';

// For the owner, after restoring a copy. The runbook in docs/ says when.
const project = process.argv[2];
if (!project) throw new Error('Say which project: npm run after-restore -- alister-ballot');
initializeApp({ projectId: project });

const [entries] = await backupBucket().getFiles({ prefix: DELETED_ACCOUNTS });
const listed = entries.map(({ name, metadata }) => ({ id: name.slice(DELETED_ACCOUNTS.length), at: new Date(metadata.timeCreated ?? 0) })).filter(({ id }) => id);
const erased = await eraseRestored(listed, googlePeople());
console.log(`${listed.length} on the list of deleted accounts. Made sure that nothing of ${erased} of them came back.`);
