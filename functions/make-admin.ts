import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { databasePeople } from './src/people/database-people.ts';
import { makeAdmin, Refused } from './src/people/people.ts';

// For the owner. The README of this folder says how.
const [project, email] = process.argv.slice(2);
if (!project || !email) throw new Error('Say which project and whose Google email: npm run make-admin -- alister-ballot someone@example.com');
// Google asks who pays for looking up a sign-in record, when it is a person who asks.
process.env['GOOGLE_CLOUD_QUOTA_PROJECT'] ??= project;
initializeApp({ projectId: project });

const { uid } = await getAuth().getUserByEmail(email);
try {
  await makeAdmin(uid, databasePeople(getFirestore()), new Date());
} catch (error) {
  if (error instanceof Refused) throw new Error('This person signed in, but did not join yet. Join in the app first.');
  throw error;
}
console.log('Done: this person is now the only Admin, and an Approved User.');
