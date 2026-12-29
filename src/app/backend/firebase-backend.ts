import { FirebaseOptions, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, deleteUser, getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  deleteField,
  doc,
  type DocumentData,
  Firestore,
  getDoc,
  getDocs,
  getDocsFromServer,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Transaction,
  updateDoc,
  where,
} from 'firebase/firestore';
import { connectFunctionsEmulator, Functions, getFunctions, httpsCallable } from 'firebase/functions';
import { type Ballot, type Change, LISTS, withChange } from '../ballot/ballot';
import type { Created, Invitation, Joined, MyGroup, OpenGroup, RememberedInvite } from '../groups/group';
import { isLanguage, Language } from '../language/language';
import { NomineeList } from '../nominees/nominee-list';
import type { Approval, Card, Decision, Person } from '../people/person';
import type { Images } from '../posters/images';
import type { Sent } from '../winners/sent';
import type { Totals } from '../totals/totals';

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
  approval: Approval;
  role: 'admin' | 'scorekeeper' | null;
  /** False for people who joined before 2026-12-30, until they join again. */
  hasEmail: boolean;
  /** The invites to Groups that wait for the approval and, after it, the ones that did not work. */
  invites?: RememberedInvite[];
}

/** What can change in an Edition on Oscar night. */
export interface EditionNow {
  /** When the Ceremony starts, or null when nobody has entered it yet. */
  ceremony: Date | null;
  /** Everything that was sent, oldest first, as the scoring rules take it. */
  announcements: Sent[];
  /** Whether the phones of players follow the Leaderboards by themselves. */
  liveUpdates: boolean;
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
    const { displayName, photoUrl, language, approval, role, email, invites } = profile;
    return { displayName, photoUrl, language: isLanguage(language) ? language : 'en-US', approval, role: role ?? null, hasEmail: !!email, invites: invites ?? [] };
  }

  /**
   * On the server, which adds the email and photo of the sign-in, and counts who is waiting. For someone
   * who already joined, it only adds the email that is missing. Fails without a connection.
   */
  async join({ displayName, language }: Pick<Profile, 'displayName' | 'language'>): Promise<'joined' | 'full'> {
    try {
      await httpsCallable(this.server, 'join')({ displayName, language });
      return 'joined';
    } catch (error) {
      if (isServerError(error, 'resource-exhausted')) return 'full';
      throw error;
    }
  }

  saveLanguage(id: string, language: Language): Promise<void> {
    return updateDoc(doc(this.database, 'users', id), { language });
  }

  /** When the Ceremony of an Edition starts, or null when nobody has entered it yet. */
  async readCeremony(edition: string): Promise<Date | null> {
    const ceremonyAt = (await getDoc(doc(this.database, 'editions', edition))).get('ceremonyAt');
    return ceremonyAt instanceof Timestamp ? ceremonyAt.toDate() : null;
  }

  /** Follows an Edition until the function it returns is called. `failed` is only called when the database refuses. */
  watchEdition(edition: string, changed: (now: EditionNow) => void, failed: () => void): () => void {
    return onSnapshot(
      doc(this.database, 'editions', edition),
      (found) => {
        // Without a connection it first says that there is nothing, which is not true.
        if (!found.exists() && found.metadata.fromCache) return;
        const { ceremonyAt, announcements, liveUpdates } = found.data() ?? {};
        changed({
          ceremony: ceremonyAt instanceof Timestamp ? ceremonyAt.toDate() : null,
          announcements: (announcements ?? []).map(({ category, winners, at }: DocumentData) => ({ category, winners, at: at.toDate() })),
          liveUpdates: liveUpdates ?? true,
        });
      },
      failed,
    );
  }

  /**
   * For the Admin and Scorekeepers: all the Winners of a Category from now on. It resolves once the server saved them and
   * counted the points. Fails at once without a connection, and is never sent later. Repeating it is safe.
   */
  async enterWinners(edition: string, category: string, winners: string[]): Promise<'saved' | 'before-lock' | 'not-allowed'> {
    try {
      await httpsCallable(this.server, 'enterWinners', { timeout: 30_000 })({ edition, category, winners });
      return 'saved';
    } catch (error) {
      const { code } = error as { code?: string };
      if (code === 'functions/failed-precondition') return 'before-lock';
      if (code === 'functions/permission-denied') return 'not-allowed';
      throw error;
    }
  }

  /** Only for the Admin. Fails without a connection, as every transaction does, so that it never changes later by surprise. */
  async saveLiveUpdates(edition: string, liveUpdates: boolean): Promise<void> {
    const found = doc(this.database, 'editions', edition);
    await runTransaction(
      this.database,
      async (transaction) => {
        await transaction.get(found);
        transaction.update(found, { liveUpdates });
      },
      { maxAttempts: 1 },
    );
  }

  /** The Nominees of an Edition, or null before they are loaded. */
  async readNominees(edition: string): Promise<NomineeList | null> {
    return ((await getDoc(doc(this.database, 'nominees', edition))).data() as NomineeList | undefined) ?? null;
  }

  /** Where the images are, or null when there are none. After they expire, the access rules refuse to say. */
  async readImages(edition: string): Promise<Images | null> {
    return ((await getDoc(doc(this.database, 'images', edition))).data() as Images | undefined) ?? null;
  }

  /** Someone else's only opens after the Lock, between Approved Users. The Admin can read any of them. */
  async readBallot(edition: string, person: string): Promise<Ballot> {
    return toBallot((await getDoc(this.ballot(edition, person))).data());
  }

  /** Fails without a connection, as every transaction does. A pick sent late could arrive after the Lock, when the person thought it was saved. */
  async savePick(edition: string, person: string, change: Change, countFilled: (ballot: Ballot) => number): Promise<void> {
    const { category, pick, nominee } = change;
    const save = async (transaction: Transaction) => {
      // Another phone of theirs may have picked something since this one read the Ballot.
      const ballot = toBallot((await transaction.get(this.ballot(edition, person))).data());
      // Only this pick changes, so that phone loses nothing.
      transaction.set(this.ballot(edition, person), { [LISTS[pick]]: { [category]: nominee ?? deleteField() }, savedAt: serverTimestamp() }, { merge: true });
      transaction.set(this.progress(edition, person), { filled: countFilled(withChange(ballot, change)) });
    };
    // By default it tries five times, with longer and longer waits, before saying that it failed.
    await runTransaction(this.database, save, { maxAttempts: 1 });
  }

  /** Everyone who is approved, for people who are approved too. Fails without a connection, instead of finding nobody. */
  async readCards(): Promise<Card[]> {
    const { docs } = await getDocsFromServer(collection(this.database, 'cards'));
    return docs.map((card) => toCard(card.id, card.data()));
  }

  /** The name and photo of one person, or null when there is nobody. Refused for who is not approved, except to the Admin. */
  async readCard(person: string): Promise<(Card & { isApproved: boolean }) | null> {
    const card = (await getDoc(doc(this.database, 'cards', person))).data();
    if (card) return { ...toCard(person, card), isApproved: true };
    const profile = (await getDoc(doc(this.database, 'users', person))).data();
    return profile ? { ...toCard(person, profile), isApproved: false } : null;
  }

  /** How many people picked each Nominee, or null until the server has counted. Refused before the Lock. */
  async readTotals(edition: string): Promise<Totals | null> {
    return ((await getDoc(doc(this.database, 'totals', edition))).data() as Totals | undefined) ?? null;
  }

  /** Only for the Admin. It never reads the picks. */
  async readPeople(approval: Approval, edition: string): Promise<Person[]> {
    const { docs } = await getDocs(query(collection(this.database, 'users'), where('approval', '==', approval)));
    return Promise.all(
      docs.map(async (profile) => {
        const { displayName, photoUrl, email, joinedAt, invites, role } = profile.data();
        const progress = await getDoc(this.progress(edition, profile.id));
        return {
          id: profile.id,
          displayName,
          photoUrl,
          email: email ?? null,
          joinedAt: joinedAt.toDate(),
          filled: progress.get('filled') ?? 0,
          invite: waitingFor(invites),
          isScorekeeper: role === 'scorekeeper',
        };
      }),
    );
  }

  /** Only for the Admin. Repeating it is safe, and finishes what failed halfway. */
  async decideAboutPeople(ids: string[], decision: Decision): Promise<void> {
    await httpsCallable(this.server, 'decideAboutPeople')({ ids, decision });
  }

  /** The Groups the person is in. One read for each. Without a connection it fails, instead of finding none. */
  async readGroups(person: string): Promise<MyGroup[]> {
    const { docs } = await getDocsFromServer(query(collection(this.database, 'groups'), where('members', 'array-contains', person)));
    return docs.map((group) => {
      const { name, members } = group.data();
      return { id: group.id, name, people: members.length, isOwner: members[0] === person };
    });
  }

  createGroup(name: string): Promise<Created> {
    return this.askAboutGroups('create', { name });
  }

  /** Null when there is no such Group, or it is not one of theirs. Two reads for each person in it. */
  async openGroup(group: string, edition: string): Promise<OpenGroup | null> {
    try {
      return await this.askAboutGroups<OpenGroup>('open', { group, edition });
    } catch (error) {
      if (isServerError(error, 'not-found', 'permission-denied')) return null;
      throw error;
    }
  }

  /** While the person is waiting for the approval, it also remembers the invite. */
  openInvite(token: string): Promise<Invitation> {
    return this.askAboutGroups('open-invite', { token });
  }

  joinGroup(token: string): Promise<Joined> {
    return this.askAboutGroups('join', { token });
  }

  async leaveGroup(group: string): Promise<void> {
    await this.askAboutGroups('leave', { group });
  }

  async renameGroup(group: string, name: string): Promise<void> {
    await this.askAboutGroups('rename', { group, name });
  }

  /** Resolves to what comes after /invite/ in the new link. */
  replaceInvite(group: string): Promise<string> {
    return this.askAboutGroups('replace-invite', { group });
  }

  async removeFromGroup(group: string, person: string): Promise<void> {
    await this.askAboutGroups('remove', { group, person });
  }

  private async askAboutGroups<Answer>(action: string, asked: object): Promise<Answer> {
    return (await httpsCallable<object, Answer>(this.server, 'groups')({ action, ...asked })).data;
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

  private progress(edition: string, person: string) {
    return doc(this.database, 'editions', edition, 'progress', person);
  }

  private watched(edition: string, person: string) {
    return doc(this.database, 'editions', edition, 'watched', person);
  }
}

function toBallot(saved: DocumentData | undefined): Ballot {
  return { predictions: saved?.['predictions'] ?? {}, favorites: saved?.['favorites'] ?? {} };
}

/** The names of the Groups whose invites wait for the approval. */
function waitingFor(invites: RememberedInvite[] = []): string | null {
  return (
    invites
      .filter(({ token }) => token)
      .map(({ groupName }) => groupName)
      .join(', ') || null
  );
}

function isServerError(error: unknown, ...codes: string[]): boolean {
  return codes.some((code) => (error as { code?: string } | null)?.code === `functions/${code}`);
}

function toCard(id: string, { displayName, photoUrl }: DocumentData): Card {
  return { id, displayName, photoUrl: photoUrl ?? null };
}

function isAuthError(error: unknown, ...codes: string[]): boolean {
  return codes.some((code) => (error as { code?: string } | null)?.code === `auth/${code}`);
}
