import { FirebaseOptions, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, deleteUser, getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  deleteField,
  doc,
  Firestore,
  getDoc,
  getFirestore,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Transaction,
  updateDoc,
} from 'firebase/firestore';
import { connectFunctionsEmulator, Functions, getFunctions, httpsCallable } from 'firebase/functions';
import { type Ballot, type Change, LISTS } from '../ballot/ballot';
import { isLanguage, Language } from '../language/language';
import { NomineeList } from '../nominees/nominee-list';
import type { Images } from '../posters/images';

const OWN_ADDRESS = 'awards-ballot.alister.dev';
/** The same as in functions/src/defaults.ts. */
const SERVER_REGION = 'southamerica-east1';

export interface Account {
  id: string;
  googleName: string;
  photoUrl: string | null;
}

export interface Profile {
  displayName: string;
  photoUrl: string | null;
  language: Language;
}

/** The only file that uses Firebase. */
export class FirebaseBackend {
  private constructor(
    private readonly auth: Auth,
    private readonly database: Firestore,
    private readonly server: Functions,
  ) {}

  /** Firebase Hosting tells the app which project it is on, so one build works on all of them. */
  static async open(): Promise<FirebaseBackend> {
    const response = await fetch('/__/firebase/init.json');
    if (!response.ok) throw new Error(`No Firebase settings: ${response.status}`);
    const settings: FirebaseOptions = await response.json();
    // Browsers that block other sites' storage need the sign-in to run on the app's own address.
    if (location.hostname === OWN_ADDRESS) settings.authDomain = OWN_ADDRESS;

    const app = initializeApp(settings);
    const backend = new FirebaseBackend(getAuth(app), getFirestore(app), getFunctions(app, SERVER_REGION));
    // Project ids that start with "demo-" only exist in the local test database.
    if (settings.projectId?.startsWith('demo-')) {
      connectAuthEmulator(backend.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(backend.database, '127.0.0.1', 8080);
      connectFunctionsEmulator(backend.server, '127.0.0.1', 5001);
    }
    return backend;
  }

  watchAccount(changed: (account: Account | null) => void): void {
    onAuthStateChanged(this.auth, (user) => changed(user && { id: user.uid, googleName: user.displayName ?? '', photoUrl: user.photoURL }));
  }

  /** Resolves to false when the person closes Google's window. */
  async signIn(): Promise<boolean> {
    const google = new GoogleAuthProvider();
    google.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(this.auth, google);
      return true;
    } catch (error) {
      if (isAuthError(error, 'popup-closed-by-user', 'cancelled-popup-request')) return false;
      throw error;
    }
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }

  /** Erases everything about the person, on the server. Fails unless the server says that it finished. */
  async eraseAccount(): Promise<void> {
    await httpsCallable(this.server, 'eraseAccount')();
  }

  /** For people who did not join, so there is nothing else. Google asks for a new sign-in first when the last one is old. */
  async eraseSignIn(): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) return;
    try {
      await deleteUser(user);
    } catch (error) {
      if (!isAuthError(error, 'requires-recent-login')) throw error;
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
      await deleteUser(user);
    }
  }

  async readProfile(id: string): Promise<Profile | null> {
    const profile = (await getDoc(doc(this.database, 'users', id))).data();
    if (!profile) return null;
    const { displayName, photoUrl, language } = profile;
    return { displayName, photoUrl, language: isLanguage(language) ? language : 'en-US' };
  }

  /**
   * Fails without a connection, as every transaction does. A plain write would wait for the connection
   * to return, with no answer for the person.
   */
  async createProfile(choices: Pick<Profile, 'displayName' | 'language'>): Promise<void> {
    const { currentUser } = this.auth;
    if (!currentUser) throw new Error('Nobody is signed in');
    // The access rules compare the photo with the one in the sign-in token.
    const { claims } = await currentUser.getIdTokenResult();
    const join = async (transaction: Transaction) => {
      transaction.set(doc(this.database, 'users', currentUser.uid), {
        ...choices,
        photoUrl: claims['picture'] ?? null,
        approval: 'pending',
        joinedAt: serverTimestamp(),
      });
    };
    // By default it tries five times, with longer and longer waits, before saying that it failed.
    await runTransaction(this.database, join, { maxAttempts: 1 });
  }

  saveLanguage(id: string, language: Language): Promise<void> {
    return updateDoc(doc(this.database, 'users', id), { language });
  }

  /** When the Ceremony of an Edition starts, or null when nobody has entered it yet. */
  async readCeremony(edition: string): Promise<Date | null> {
    const ceremonyAt = (await getDoc(doc(this.database, 'editions', edition))).get('ceremonyAt');
    return ceremonyAt instanceof Timestamp ? ceremonyAt.toDate() : null;
  }

  /** The Nominees of an Edition, or null before they are loaded. */
  async readNominees(edition: string): Promise<NomineeList | null> {
    return ((await getDoc(doc(this.database, 'nominees', edition))).data() as NomineeList | undefined) ?? null;
  }

  /** Where the images are, or null when there are none. After they expire, the access rules refuse to say. */
  async readImages(edition: string): Promise<Images | null> {
    return ((await getDoc(doc(this.database, 'images', edition))).data() as Images | undefined) ?? null;
  }

  async readBallot(edition: string, person: string): Promise<Ballot> {
    const ballot = (await getDoc(this.ballot(edition, person))).data();
    return { predictions: ballot?.['predictions'] ?? {}, favorites: ballot?.['favorites'] ?? {} };
  }

  /** Fails without a connection, like joining. A pick sent late could arrive after the Lock, when the person thought it was saved. */
  async savePick(edition: string, person: string, { category, pick, nominee }: Change): Promise<void> {
    const save = async (transaction: Transaction) => {
      // Only this pick changes, so another phone that is open at the same time loses nothing.
      transaction.set(this.ballot(edition, person), { [LISTS[pick]]: { [category]: nominee ?? deleteField() }, savedAt: serverTimestamp() }, { merge: true });
    };
    await runTransaction(this.database, save, { maxAttempts: 1 });
  }

  /** The ids of the Films the person has watched. */
  async readWatched(edition: string, person: string): Promise<string[]> {
    return Object.keys((await getDoc(this.watched(edition, person))).get('films') ?? {});
  }

  /**
   * Waits for the connection, unlike a pick, because the Lock does not affect it. So it can take long to resolve,
   * and only fails when the database refuses. Only this Film changes, so nothing is lost when a mark arrives late.
   */
  saveWatched(edition: string, person: string, film: string, watched: boolean): Promise<void> {
    return setDoc(this.watched(edition, person), { films: { [film]: watched || deleteField() } }, { merge: true });
  }

  private ballot(edition: string, person: string) {
    return doc(this.database, 'editions', edition, 'ballots', person);
  }

  private watched(edition: string, person: string) {
    return doc(this.database, 'editions', edition, 'watched', person);
  }
}

function isAuthError(error: unknown, ...codes: string[]): boolean {
  return codes.some((code) => (error as { code?: string } | null)?.code === `auth/${code}`);
}
