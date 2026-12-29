import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSlideToggle, type MatSlideToggleChange } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import { Session } from '../session/session';
import { FROM_GRID } from './winner-page';
import { type Entry, WinnersStore } from './winners-store';

/** Where the Admin and the Scorekeepers see every Category, and what they just entered. */
@Component({
  selector: 'app-winners-page',
  imports: [BackArrow, MatButton, MatIconButton, MatProgressBar, MatSlideToggle, NgTemplateOutlet, RouterLink, TranslatePipe],
  templateUrl: './winners-page.html',
  styleUrl: './winners-page.scss',
})
export class WinnersPage {
  private readonly language = inject(LanguageService).current;
  protected readonly store = inject(WinnersStore);

  protected readonly fromGrid = FROM_GRID;
  protected readonly done = computed(() => this.store.categories().filter(({ winners }) => winners.length).length);
  protected readonly last = computed(() => this.store.edition()?.announcements.at(-1) ?? null);

  protected readonly switching = signal(false);
  protected readonly switchFailed = signal(false);

  constructor() {
    inject(Session).start();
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

  private categoryOf = (id: string) => this.store.categories().find((category) => category.id === id)!;
}
