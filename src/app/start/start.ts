import { Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { BallotStore } from '../ballot/ballot-store';
import { BallotWall } from '../ballot/ballot-wall';
import { CategoryPage } from '../ballot/category-page';
import { Films } from '../films/films';
import { WatchedStore } from '../films/watched-store';
import { Session } from '../session/session';
import { Join } from './join';
import { SignIn } from './sign-in';

/** The app's address. What it shows depends on how far the person has come. */
@Component({
  selector: 'app-start',
  imports: [BallotWall, CategoryPage, Films, Join, MatButton, SignIn, TranslatePipe],
  template: `
    @let state = session.state();
    @switch (state.kind) {
      @case ('loading') {
        <p class="message" role="status">{{ 'start.loading' | translate }}</p>
      }
      @case ('failed') {
        <div class="message">
          <p role="alert">{{ 'start.failed' | translate }}</p>
          <button matButton="filled" type="button" (click)="session.retry()">{{ 'start.retry' | translate }}</button>
        </div>
      }
      @case ('signed-out') {
        <app-sign-in [notice]="state.notice" />
      }
      @case ('joining') {
        <app-join [account]="state.account" />
      }
      @case ('joined') {
        @if (tab() === 'groups') {
          <h1>{{ 'tabs.groups' | translate }}</h1>
          <p class="soon">{{ 'soon.groups' | translate }}</p>
        } @else if (tab() === 'leaderboard') {
          <h1>{{ 'tabs.leaderboard' | translate }}</h1>
          <p class="soon">{{ 'soon.leaderboard' | translate }}</p>
        } @else if (status() === 'loading') {
          <p class="message" role="status">{{ 'start.loading' | translate }}</p>
        } @else if (status() === 'failed') {
          <div class="message">
            <p role="alert">{{ 'start.failed' | translate }}</p>
            <button matButton="filled" type="button" (click)="retry()">{{ 'start.retry' | translate }}</button>
          </div>
        } @else if (tab() === 'films') {
          <app-films />
        } @else if (opened(); as opened) {
          <app-category-page [category]="opened" />
        } @else {
          <app-ballot-wall [displayName]="state.displayName" [photoUrl]="state.photoUrl" />
        }
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    h1 {
      font-size: 44px;
    }
    .soon {
      margin-top: 16px;
    }
    .message {
      display: grid;
      justify-items: start;
      gap: 16px;
      padding-block: 64px;
    }
  `,
})
export class Start {
  protected readonly session = inject(Session);
  private readonly ballot = inject(BallotStore);
  private readonly watched = inject(WatchedStore);

  /** Comes from the address. */
  readonly category = input<string>();
  /** Comes from the list of addresses. Without one, it is the Ballot. */
  readonly tab = input<'films' | 'groups' | 'leaderboard'>();
  /** Without the Watched marks, only the Films have to wait. */
  protected readonly status = computed(() => {
    const [ballot, watched] = [this.ballot.status(), this.watched.status()];
    if (ballot === 'loading' || watched === 'loading') return 'loading';
    return ballot === 'open' && this.tab() === 'films' ? watched : ballot;
  });
  protected readonly opened = computed(() => this.ballot.categories().find(({ id }) => id === this.category()));

  constructor() {
    this.session.start();
  }

  protected retry(): void {
    for (const store of [this.ballot, this.watched]) if (store.status() === 'failed') store.retry();
  }
}
