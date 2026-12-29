import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Clipboard } from '@angular/cdk/clipboard';
import { Component, computed, DOCUMENT, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { Backend } from '../backend/backend';
import type { FirebaseBackend } from '../backend/firebase-backend';
import { BallotStore } from '../ballot/ballot-store';
import { EDITION } from '../ballot/edition';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import { Avatar } from '../people/avatar';
import { Session } from '../session/session';
import { Start } from '../start/start';
import { GROUP_MOST_PEOPLE, type Member, type OpenGroup } from './group';
import { GroupNameForm } from './group-name-form';

/** What the page asks before it does something. Texts of the app, and who goes in them. */
interface Question {
  title: string;
  about: string;
  confirm: string;
  next?: string;
  act: (backend: FirebaseBackend) => Promise<void>;
}

/** As long as the Admin has to undo a Winner. */
const TIME_TO_UNDO = 8000;

/** Opening a full Group is 400 reads, so it is not read again each time the person comes back to the app. */
const READ_AGAIN_AFTER = 60_000;

/** Who is in a Group and how full each Ballot is, before the first Winner. The server checks who is asking. */
@Component({
  selector: 'app-group-page',
  imports: [
    Avatar,
    BackArrow,
    CdkTrapFocus,
    GroupNameForm,
    MatButton,
    MatCardModule,
    MatIconButton,
    MatListModule,
    MatMenuModule,
    MatProgressBar,
    RouterLink,
    Start,
    TranslatePipe,
  ],
  templateUrl: './group-page.html',
  styleUrl: './group-page.scss',
  host: { '(document:visibilitychange)': 'comeBack()' },
})
export class GroupPage {
  private readonly backend = inject(Backend);
  private readonly ballot = inject(BallotStore);
  private readonly clipboard = inject(Clipboard);
  private readonly document = inject(DOCUMENT);
  private readonly language = inject(LanguageService).current;
  private readonly router = inject(Router);
  private readonly snackBar = inject(MatSnackBar);
  private readonly translate = inject(TranslateService);
  protected readonly session = inject(Session);

  /** Comes from the address. */
  readonly group = input.required<string>();

  protected readonly me = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' && state.approval === 'approved' ? state.id : null;
  });
  /** Someone else can sign in on this phone. Then everything below starts again, so that nothing of the last person stays. */
  private readonly visit = computed(() => (this.session.state().kind === 'joined' ? `${this.me()}/${this.group()}` : null));
  /** Null while it opens. */
  protected readonly opened = linkedSignal<unknown, OpenGroup | 'gone' | null>({ source: this.visit, computation: () => null });
  protected readonly notice = linkedSignal<unknown, 'failed' | 'replaced' | 'copied' | null>({ source: this.visit, computation: () => null });
  /** One at a time, at the top of the page. */
  protected readonly asking = linkedSignal<unknown, Question | 'name' | null>({ source: this.visit, computation: () => null });
  protected readonly notDone = signal(false);
  protected readonly working = signal(false);
  private readAt = 0;
  /** Goes up with each reading and each change, so that an answer that comes too late changes nothing. */
  private version = 0;

  protected readonly categories = computed(() => this.ballot.categories().length);
  protected readonly isFull = computed(() => this.people().length >= GROUP_MOST_PEOPLE);
  /** Who was just taken out, and can still be brought back. */
  private readonly onTheWayOut = signal<ReadonlySet<string>>(new Set());
  /** Ends when the server answered for each of them, and fails when it did not take someone out. */
  private readonly removals = new Set<Promise<void>>();
  private readonly people = computed(() => {
    const opened = this.opened();
    return opened && opened !== 'gone' ? opened.people.filter(({ id }) => !this.onTheWayOut().has(id)) : [];
  });
  protected readonly owner = computed(() => this.people()[0]?.id);
  /** Who has the most left first. Before the Nominees come out, there is nothing to fill in. */
  protected readonly lists = computed(() => {
    const all = [...this.people()].sort((one, other) => one.filled - other.filled || one.displayName.localeCompare(other.displayName, this.language()));
    const total = this.categories();
    if (!total) return [{ title: null, people: all }];
    return [
      { title: 'group.missing', people: all.filter(({ filled }) => filled < total) },
      { title: 'group.complete', people: all.filter(({ filled }) => filled >= total) },
    ].filter(({ people }) => people.length);
  });

  protected readonly dots = 'M12 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z';
  protected readonly cross = 'M6.5 6.5l11 11M17.5 6.5l-11 11';
  protected readonly canShare = !!this.document.defaultView?.navigator.share;

  constructor() {
    this.session.start();
    effect(() => {
      if (this.visit()) untracked(() => this.load());
    });
  }

  protected async load(): Promise<void> {
    if (!this.me()) return this.opened.set('gone');
    this.notice.set(null);
    this.readAt = Date.now();
    const version = ++this.version;
    try {
      const opened = await (await this.backend.open()).openGroup(this.group(), EDITION);
      if (version === this.version) this.opened.set(opened ?? 'gone');
    } catch {
      // What is on the screen stays there.
      if (version === this.version && !this.opened()) this.notice.set('failed');
    }
  }

  protected comeBack(): void {
    if (this.document.visibilityState === 'visible' && this.me() && Date.now() - this.readAt > READ_AGAIN_AFTER) this.load();
  }

  protected copy(invite: string): void {
    if (this.clipboard.copy(this.link(invite))) this.notice.set('copied');
  }

  /** The person can also close what the phone shows, which is not a failure. */
  protected async send(invite: string, name: string): Promise<void> {
    const text = this.translate.instant('group.message', { name });
    await this.document.defaultView!.navigator.share({ text, url: this.link(invite) }).catch(() => {});
  }

  protected ask(question: Question | 'name' | null): void {
    this.notDone.set(false);
    this.asking.set(question);
  }

  protected readonly rename = async (name: string): Promise<null> => {
    await (await this.backend.open()).renameGroup(this.group(), name);
    this.change({ name });
    return null;
  };

  protected askToReplace(): void {
    const act = async (backend: FirebaseBackend) => {
      this.change({ invite: await backend.replaceInvite(this.group()) });
      this.notice.set('replaced');
    };
    this.ask({ title: 'group.replaceTitle', about: 'group.replaceAbout', confirm: 'group.replace', act });
  }

  protected askToLeave(): void {
    const [owner, next] = this.people();
    const about = owner?.id !== this.me() ? 'group.leaveAbout' : next ? 'group.leavePasses' : 'group.leaveLast';
    const act = async (backend: FirebaseBackend) => {
      await backend.leaveGroup(this.group());
      await this.router.navigateByUrl('/groups');
    };
    this.ask({ title: 'group.leaveTitle', about, confirm: 'group.leave', next: next?.displayName, act });
  }

  protected async answer({ act }: Question): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.notDone.set(false);
    this.notice.set(null);
    try {
      // Whoever was just taken out has to be out. Otherwise the Group could pass to them.
      this.snackBar.dismiss();
      await Promise.all(this.removals);
    } catch {
      // The message says who is still there, so what the question said is not true any more.
      this.asking.set(null);
      this.working.set(false);
      return;
    }
    try {
      await act(await this.backend.open());
      this.asking.set(null);
    } catch {
      this.notDone.set(true);
    } finally {
      this.working.set(false);
    }
  }

  /**
   * Shows it at once, and asks the server only when the message closes without "Undo". It works also after the person
   * leaves this page. If the app closes before that, nobody is taken out.
   */
  protected remove({ id, displayName: name }: Member): void {
    const group = this.group();
    this.onTheWayOut.update((ids) => new Set([...ids, id]));
    const bringBack = () => this.onTheWayOut.update((ids) => new Set([...ids].filter((one) => one !== id)));
    const message = this.snackBar.open(this.translate.instant('group.removed', { name }), this.translate.instant('group.undo'), { duration: TIME_TO_UNDO });
    const removal = firstValueFrom(message.afterDismissed()).then(async ({ dismissedByAction }) => {
      try {
        if (dismissedByAction) return;
        await (await this.backend.open()).removeFromGroup(group, id);
        const opened = this.opened();
        if (opened && opened !== 'gone') this.change({ people: opened.people.filter((one) => one.id !== id) });
      } catch (error) {
        this.snackBar.open(this.translate.instant('group.notRemoved', { name }), undefined, { duration: 6000 });
        throw error;
      } finally {
        bringBack();
        this.removals.delete(removal);
      }
    });
    this.removals.add(removal);
    // The message already said it. Only leaving, or replacing the link, waits for the answer.
    removal.catch(() => {});
  }

  /** What the server just saved, without reading everyone again. */
  private change(changes: Partial<OpenGroup>): void {
    this.version++;
    this.opened.update((opened) => (opened && opened !== 'gone' ? { ...opened, ...changes } : opened));
  }

  private link = (invite: string) => `${this.document.location.origin}/invite/${invite}`;
}
