import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { Backend } from '../backend/backend';
import type { Account, FirebaseBackend, Profile } from '../backend/firebase-backend';
import { Language } from '../language/language';
import { saveSetting } from '../device/device-storage';
import { LanguageService } from '../language/language-service';

export type SessionState =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'signed-out'; notice?: 'declined' | 'erased' | 'failed' }
  | { kind: 'joining'; account: Account }
  | ({ kind: 'joined'; id: string } & Pick<Profile, 'displayName' | 'photoUrl' | 'approval' | 'role' | 'invites'>);

/** Who saw on this phone that they were waiting, so that they are welcomed once. */
export const WAITED = 'waited';

/** Who is using the app, from opening it to having joined. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly backend = inject(Backend);
  private readonly language = inject(LanguageService);
  private readonly document = inject(DOCUMENT);
  private readonly current = signal<SessionState>({ kind: 'loading' });
  private account: Account | null = null;
  private watching = false;
  private leaving?: 'declined' | 'erased';

  readonly state = this.current.asReadonly();

  async start(): Promise<void> {
    if (this.watching) return;
    this.current.set({ kind: 'loading' });
    try {
      const backend = await this.backend.open();
      if (this.watching) return;
      this.watching = true;
      backend.watchAccount((account) => this.show(backend, account));
      this.document.addEventListener('visibilitychange', () => this.lookAgain());
    } catch {
      this.current.set({ kind: 'failed' });
    }
  }

  async retry(): Promise<void> {
    if (!this.watching) return this.start();
    await this.show(await this.backend.open(), this.account);
  }

  async signIn(): Promise<void> {
    try {
      const backend = await this.backend.open();
      await backend.signIn();
    } catch {
      this.current.set({ kind: 'signed-out', notice: 'failed' });
    }
  }

  /** "full" when too many people are already waiting for the Admin. */
  async join(displayName: string): Promise<'joined' | 'full'> {
    const account = this.account;
    if (!account) return 'joined';
    const backend = await this.backend.open();
    const answer = await backend.join({ displayName, language: this.language.current() });
    // They may have joined on another phone, with another name, or left while the server was answering.
    if (answer === 'joined' && this.account === account) await this.show(backend, account);
    return answer;
  }

  /** Leaves without joining, which erases the sign-in record. */
  async decline(): Promise<void> {
    this.leaving = 'declined';
    try {
      const backend = await this.backend.open();
      await backend.eraseSignIn();
    } catch (error) {
      this.leaving = undefined;
      throw error;
    }
  }

  /** Erases the account for good. The person is only signed out after the server says that it finished. */
  async erase(): Promise<void> {
    const backend = await this.backend.open();
    await backend.eraseAccount();
    this.leaving = 'erased';
    await backend.signOut();
  }

  async signOut(): Promise<void> {
    const backend = await this.backend.open();
    await backend.signOut();
  }

  async chooseLanguage(language: Language): Promise<void> {
    await this.language.choose(language);
    const state = this.current();
    if (state.kind !== 'joined') return;
    const backend = await this.backend.open();
    await backend.saveLanguage(state.id, language).catch(() => {}); // The device keeps the choice.
  }

  private async show(backend: FirebaseBackend, account: Account | null): Promise<void> {
    this.account = account;
    if (!account) {
      this.current.set({ kind: 'signed-out', notice: this.leaving });
      this.leaving = undefined;
      return;
    }
    this.current.set({ kind: 'loading' });
    try {
      const profile = await backend.readProfile(account.id);
      if (this.account !== account) return;
      if (!profile) return this.current.set({ kind: 'joining', account });
      await this.language.choose(profile.language);
      this.enter(account.id, profile);
      // It can wait for the next time, because only the Admin's list shows it.
      if (!profile.hasEmail) backend.join(profile).catch(() => {});
    } catch {
      this.current.set({ kind: 'failed' });
    }
  }

  /** An installed app can stay open for days, and the Admin may have decided in the meantime. */
  async lookAgain(): Promise<void> {
    const { account } = this;
    if (this.document.visibilityState !== 'visible' || !account || this.current().kind !== 'joined') return;
    const backend = await this.backend.open();
    const profile = await backend.readProfile(account.id).catch(() => null);
    if (profile && this.account === account && this.current().kind === 'joined') this.enter(account.id, profile);
  }

  private enter(id: string, { displayName, photoUrl, approval, role, invites }: Profile): void {
    if (approval === 'pending') saveSetting(WAITED, id);
    this.current.set({ kind: 'joined', id, displayName, photoUrl, approval, role, invites });
  }
}
