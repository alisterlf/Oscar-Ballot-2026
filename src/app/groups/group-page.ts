import { Clipboard } from '@angular/cdk/clipboard';
import { Component, computed, DOCUMENT, effect, inject, Injector, input, signal, TemplateRef, untracked, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBar } from '@angular/material/progress-bar';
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
import { askGroupName } from './group-name-dialog';

/** Texts of the app, and what goes in them. */
interface Question {
  title: string;
  about: string;
  confirm: string;
  name?: string;
  next?: string;
}

/** Opening a full Group is 400 reads, so it is not read again each time the person comes back to the app. */
const READ_AGAIN_AFTER = 60_000;

/** Who is in a Group and how full each Ballot is, before the first Winner. The server checks who is asking. */
@Component({
  selector: 'app-group-page',
  imports: [Avatar, BackArrow, MatButton, MatCardModule, MatDialogModule, MatIconButton, MatListModule, MatMenuModule, MatProgressBar, RouterLink, Start, TranslatePipe],
  templateUrl: './group-page.html',
  styleUrl: './group-page.scss',
  host: { '(document:visibilitychange)': 'comeBack()' },
})
export class GroupPage {
  private readonly backend = inject(Backend);
  private readonly ballot = inject(BallotStore);
  private readonly clipboard = inject(Clipboard);
  private readonly dialog = inject(MatDialog);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly language = inject(LanguageService).current;
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  protected readonly session = inject(Session);
  private readonly confirm = viewChild.required<TemplateRef<unknown>>('confirm');

  /** Comes from the address. */
  readonly group = input.required<string>();

  protected readonly me = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' && state.approval === 'approved' ? state.id : null;
  });
  /** Null while it opens. */
  protected readonly opened = signal<OpenGroup | 'gone' | null>(null);
  protected readonly notice = signal<'failed' | 'replaced' | 'copied' | null>(null);
  protected readonly working = signal(false);
  private readAt = 0;

  protected readonly categories = computed(() => this.ballot.categories().length);
  protected readonly isFull = computed(() => this.people().length >= GROUP_MOST_PEOPLE);
  private readonly people = computed(() => {
    const opened = this.opened();
    return opened && opened !== 'gone' ? opened.people : [];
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
  protected readonly canShare = !!this.document.defaultView?.navigator.share;

  constructor() {
    this.session.start();
    effect(() => {
      const isJoined = this.session.state().kind === 'joined';
      if (this.me() && this.group()) untracked(() => this.load());
      else if (isJoined) this.opened.set('gone');
    });
  }

  protected async load(): Promise<void> {
    this.notice.set(null);
    this.readAt = Date.now();
    try {
      this.opened.set((await (await this.backend.open()).openGroup(this.group(), EDITION)) ?? 'gone');
    } catch {
      // What is on the screen stays there.
      if (!this.opened()) this.notice.set('failed');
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

  protected rename(name: string): void {
    askGroupName(this.injector, {
      title: 'group.rename',
      confirm: 'group.save',
      name,
      save: async (name) => {
        await (await this.backend.open()).renameGroup(this.group(), name);
        this.change({ name });
        return null;
      },
    });
  }

  protected async replace(): Promise<void> {
    if (!(await this.confirmed({ title: 'group.replaceTitle', about: 'group.replaceAbout', confirm: 'group.replace' }))) return;
    await this.attempt(async (backend) => {
      this.change({ invite: await backend.replaceInvite(this.group()) });
      this.notice.set('replaced');
    });
  }

  protected async remove({ id, displayName }: Member): Promise<void> {
    if (!(await this.confirmed({ title: 'group.removeTitle', about: 'group.removeAbout', confirm: 'group.remove', name: displayName }))) return;
    await this.attempt(async (backend) => {
      await backend.removeFromGroup(this.group(), id);
      this.change({ people: this.people().filter((person) => person.id !== id) });
    });
  }

  protected async leave(): Promise<void> {
    const [owner, next] = this.people();
    const about = owner?.id !== this.me() ? 'group.leaveAbout' : next ? 'group.leavePasses' : 'group.leaveLast';
    if (!(await this.confirmed({ title: 'group.leaveTitle', about, confirm: 'group.leave', next: next?.displayName }))) return;
    await this.attempt(async (backend) => {
      await backend.leaveGroup(this.group());
      await this.router.navigateByUrl('/groups');
    });
  }

  private async confirmed(question: Question): Promise<boolean> {
    const dialog = this.dialog.open<unknown, Question, boolean>(this.confirm(), { data: question, width: '448px', maxWidth: 'calc(100vw - 32px)' });
    return !!(await firstValueFrom(dialog.afterClosed()));
  }

  private async attempt(action: (backend: FirebaseBackend) => Promise<void>): Promise<void> {
    if (this.working()) return;
    this.working.set(true);
    this.notice.set(null);
    try {
      await action(await this.backend.open());
    } catch {
      this.notice.set('failed');
    } finally {
      this.working.set(false);
    }
  }

  /** What the server just saved, without reading everyone again. */
  private change(changes: Partial<OpenGroup>): void {
    this.opened.update((opened) => (opened && opened !== 'gone' ? { ...opened, ...changes } : opened));
  }

  private link = (invite: string) => `${this.document.location.origin}/invite/${invite}`;
}
