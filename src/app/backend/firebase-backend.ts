import { FirebaseApp, FirebaseOptions, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, deleteUser, getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, Firestore, getDoc, getFirestore, runTransaction, serverTimestamp, setDoc, Timestamp, Transaction, updateDoc } from 'firebase/firestore';
import { getMessaging, onRegistered, register } from 'firebase/messaging';
import { isLanguage, Language } from '../language/language';

const OWN_ADDRESS = 'awards-ballot.alister.dev';
/** The public half of the test project's Web Push key. It is not a secret. */
const WEB_PUSH_KEY = 'BKTtVpuvwEdrv7hZPDZfZas_-b1nR_AHLfgDUTtq_2HKKOU4zs_d4DG5q_LrH75G2scm2xxyt4jxuBwZPWkSJUw';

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
    private readonly app: FirebaseApp,
    private readonly auth: Auth,
    private readonly database: Firestore,
  ) {}

  /** Firebase Hosting tells the app which project it is on, so one build works on all of them. */
  static async open(): Promise<FirebaseBackend> {
    const response = await fetch('/__/firebase/init.json');
    if (!response.ok) throw new Error(`No Firebase settings: ${response.status}`);
    const settings: FirebaseOptions = await response.json();
    // Browsers that block other sites' storage need the sign-in to run on the app's own address.
    if (location.hostname === OWN_ADDRESS) settings.authDomain = OWN_ADDRESS;

    const app = initializeApp(settings);
    const backend = new FirebaseBackend(app, getAuth(app), getFirestore(app));
    // Project ids that start with "demo-" only exist in the local test database.
    if (settings.projectId?.startsWith('demo-')) {
      connectAuthEmulator(backend.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(backend.database, '127.0.0.1', 8080);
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

  /** Erases the sign-in record. Google asks for a new sign-in first when the last one is old. */
  async eraseAccount(): Promise<void> {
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

  /**
   * Lets this phone receive reminders, shown by the app's own service worker. Permission has to be given
   * before. The id Firebase gives the phone goes to the database, where only the Admin's tools read it.
   */
  async registerPhone(serviceWorkerRegistration: ServiceWorkerRegistration): Promise<void> {
    const messaging = getMessaging(this.app);
    const phone = await new Promise<string>((resolve, reject) => {
      onRegistered(messaging, resolve);
      register(messaging, { vapidKey: WEB_PUSH_KEY, serviceWorkerRegistration }).catch(reject);
    });
    const { currentUser } = this.auth;
    if (!currentUser) throw new Error('Nobody is signed in');
    await setDoc(doc(this.database, 'users', currentUser.uid, 'phones', phone), { browser: navigator.userAgent, savedAt: serverTimestamp() });
  }

  /** When the Ceremony of an Edition starts, or null when nobody has entered it yet. */
  async readCeremony(edition: string): Promise<Date | null> {
    const ceremonyAt = (await getDoc(doc(this.database, 'editions', edition))).get('ceremonyAt');
    return ceremonyAt instanceof Timestamp ? ceremonyAt.toDate() : null;
  }
}

function isAuthError(error: unknown, ...codes: string[]): boolean {
  return codes.some((code) => (error as { code?: string } | null)?.code === `auth/${code}`);
}
