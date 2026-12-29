import { Component, computed, effect, inject, signal, TemplateRef, untracked } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import { MatTabsModule } from '@angular/material/tabs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { Backend } from '../backend/backend';
import { EDITION } from '../ballot/edition';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import { FROM_LIST } from '../others/person-ballot';
import { Session } from '../session/session';
import type { Approval, Decision, Person } from './person';

/** Where the Admin lets people in and shuts them out. The access rules and the server check who is asking. */
@Component({
  selector: 'app-people-page',
  imports: [BackArrow, MatButton, MatCheckbox, MatDialogModule, MatIconButton, MatListModule, MatTabsModule, RouterLink, TranslatePipe],
  templateUrl: './people-page.html',
  styleUrl: './people-page.scss',
})
export class PeoplePage {
  private readonly backend = inject(Backend);
  private readonly dialog = inject(MatDialog);
  private readonly language = inject(LanguageService).current;
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly session = inject(Session);

  protected readonly fromList = FROM_LIST;
  protected readonly tabs: Approval[] = ['pending', 'approved', 'blocked'];
  /** Also in the address, so that going back from a Ballot opens the same one. */
  protected readonly tab = signal<Approval>(this.tabs.find((one) => one === this.route.snapshot.queryParamMap.get('tab')) ?? 'pending');
  private readonly lists = signal<Partial<Record<Approval, Person[]>>>({});
  protected readonly people = computed(() => this.lists()[this.tab()]);
  protected readonly waiting = computed(() => this.lists().pending?.length ?? 0);

  private readonly chosen = signal<ReadonlySet<string>>(new Set());
  /** Who is chosen in the list on the screen. */
  protected readonly selected = computed(() => this.people()?.filter(({ id }) => this.chosen().has(id)) ?? []);
  /** With only Scorekeepers chosen, the button removes them. */
  protected readonly roleDecision = computed<Decision>(() => {
    const selected = this.selected();
    return selected.length && selected.every(({ isScorekeeper }) => isScorekeeper) ? 'remove-scorekeeper' : 'make-scorekeeper';
  });
  protected readonly working = signal(false);
  protected readonly notice = signal<'done' | 'failed' | null>(null);

  protected readonly me = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' && state.role === 'admin' ? state.id : null;
  });

  constructor() {
    this.session.start();
    effect(() => {
      if (this.me()) untracked(() => this.show(this.tab()));
    });
  }

  protected isChosen = (id: string) => this.chosen().has(id);

  protected choose(id: string, chosen: boolean): void {
    this.chosen.update((before) => new Set(chosen ? [...before, id] : [...before].filter((one) => one !== id)));
  }

  protected chooseAll(chosen: boolean): void {
    this.chosen.set(new Set(chosen ? this.people()?.map(({ id }) => id) : []));
  }

  protected show(tab: Approval): void {
    this.tab.set(tab);
    this.chosen.set(new Set());
    this.notice.set(null);
    if (!this.lists()[tab]) this.load(tab);
    this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }

  protected async load(tab: Approval): Promise<void> {
    this.notice.set(null);
    try {
      const people = await (await this.backend.open()).readPeople(tab, EDITION);
      const sorted = people
        .filter(({ id }) => id !== this.me())
        .sort((one, other) => (tab === 'pending' ? +one.joinedAt - +other.joinedAt : one.displayName.localeCompare(other.displayName, this.language())));
      this.lists.update((lists) => ({ ...lists, [tab]: sorted }));
    } catch {
      if (this.tab() === tab) this.notice.set('failed');
    }
  }

  protected async block(confirm: TemplateRef<unknown>): Promise<void> {
    const dialog = this.dialog.open<unknown, unknown, boolean>(confirm, { width: '448px', maxWidth: 'calc(100vw - 32px)' });
    if (await firstValueFrom(dialog.afterClosed())) await this.decide('block');
  }

  protected async decide(decision: Decision): Promise<void> {
    const [from, ids] = [this.tab(), this.selected().map(({ id }) => id)];
    if (this.working() || !ids.length) return;
    this.working.set(true);
    this.notice.set(null);
    try {
      await (await this.backend.open()).decideAboutPeople(ids, decision);
      if (decision === 'make-scorekeeper' || decision === 'remove-scorekeeper') {
        const isScorekeeper = decision === 'make-scorekeeper';
        this.lists.update((lists) => ({ ...lists, [from]: lists[from]?.map((person) => (ids.includes(person.id) ? { ...person, isScorekeeper } : person)) }));
      } else {
        const to: Approval = decision === 'block' ? 'blocked' : 'approved';
        // The other list is read again when the Admin opens it, or now if it is open.
        this.lists.update((lists) => ({ ...lists, [from]: lists[from]?.filter(({ id }) => !ids.includes(id)), [to]: undefined }));
        if (this.tab() === to) this.show(to);
      }
      if (this.tab() !== from) return;
      this.chosen.set(new Set());
      this.notice.set('done');
    } catch {
      this.notice.set('failed');
    } finally {
      this.working.set(false);
    }
  }

  protected counted = (count: number) => (count ? ` (${count})` : '');
  protected date = (date: Date) => new Intl.DateTimeFormat(this.language(), { dateStyle: 'medium' }).format(date);
}
