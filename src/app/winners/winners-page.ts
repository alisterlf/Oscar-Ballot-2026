import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSlideToggle, type MatSlideToggleChange } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { BallotStore } from '../ballot/ballot-store';
import { lockOf } from '../ballot/lock';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import { namesOf } from '../nominees/nominee-names';
import { Session } from '../session/session';
import { WinnerSheet, type WinnerSheetData } from './winner-sheet';
import { type Entry, WinnersStore } from './winners-store';

/** Where the Admin and the Scorekeepers enter who won. The server checks who is asking, and whether the Lock has passed. */
@Component({
  selector: 'app-winners-page',
  imports: [BackArrow, MatButton, MatIconButton, MatProgressBar, MatSlideToggle, NgTemplateOutlet, RouterLink, TranslatePipe],
  templateUrl: './winners-page.html',
  styleUrl: './winners-page.scss',
})
export class WinnersPage {
  private readonly session = inject(Session);
  private readonly sheets = inject(MatBottomSheet);
  private readonly language = inject(LanguageService).current;
  protected readonly ballot = inject(BallotStore);
  protected readonly store = inject(WinnersStore);

  protected readonly role = computed(() => {
    const state = this.session.state();
    return state.kind === 'joined' ? state.role : null;
  });
  protected readonly status = computed(() => {
    if (this.ballot.status() === 'failed' || this.store.failed()) return 'failed';
    return this.ballot.status() === 'open' && this.store.edition() ? 'open' : 'loading';
  });
  private readonly attempts = signal(0);

  /** Null when nobody has entered the time of the Ceremony. */
  protected readonly lock = computed(() => {
    const ceremony = this.store.edition()?.ceremony;
    return ceremony ? lockOf(ceremony) : null;
  });
  protected readonly isOpen = computed(() => {
    const lock = this.lock();
    return lock !== null && lock <= this.ballot.now();
  });

  protected readonly categories = computed(() =>
    this.ballot.categories().map(({ id, name, nominates, nominees }) => {
      const named = nominees
        .filter(({ withdrawn }) => !withdrawn)
        .map((nominee) => ({ id: nominee.id, ...namesOf(nominates, nominee, this.ballot.films().get(nominee.film)!, this.language(), this.ballot.images()) }));
      const winners = this.store.winnersOf(id);
      return { id, name: name[this.language()], nominees: named, winners, pending: this.store.pendingIn(id) };
    }),
  );
  protected readonly done = computed(() => this.categories().filter(({ winners }) => winners.length).length);
  protected readonly last = computed(() => this.store.edition()?.announcements.at(-1) ?? null);

  protected readonly switching = signal(false);
  protected readonly switchFailed = signal(false);

  constructor() {
    this.session.start();
    effect((onCleanup) => {
      this.attempts();
      if (this.role()) onCleanup(this.store.watch());
    });
  }

  protected retry(): void {
    if (this.ballot.status() === 'failed') this.ballot.retry();
    this.attempts.update((count) => count + 1);
  }

  protected async open(id: string): Promise<void> {
    const { name, nominees, winners } = this.categoryOf(id);
    const data: WinnerSheetData = { name, nominees, winners };
    const chosen = await firstValueFrom(this.sheets.open<WinnerSheet, WinnerSheetData, string[]>(WinnerSheet, { data, ariaLabel: name }).afterDismissed());
    if (chosen) this.store.enter({ category: id, winners: chosen });
  }

  protected async switchLive({ checked, source }: MatSlideToggleChange): Promise<void> {
    // The switch turned itself. Only the database decides that, or a change that was not saved would stay on.
    source.checked = this.store.edition()!.liveUpdates;
    this.switchFailed.set(false);
    this.switching.set(true);
    await this.store.saveLiveUpdates(checked).catch(() => this.switchFailed.set(true));
    this.switching.set(false);
  }

  protected nameOf = (category: string) => this.categoryOf(category).name;

  protected namesOf({ category, winners }: Entry): string {
    const names = this.categoryOf(category)
      .nominees.filter(({ id }) => winners.includes(id))
      .map(({ name }) => name);
    return new Intl.ListFormat(this.language()).format(names);
  }

  protected time = (date: Date) => new Intl.DateTimeFormat(this.language(), { timeStyle: 'short' }).format(date);
  protected day = (date: Date) => new Intl.DateTimeFormat(this.language(), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(date);
  protected roundUp = Math.ceil;

  private categoryOf = (id: string) => this.categories().find((category) => category.id === id)!;
}
