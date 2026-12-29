import { Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { BallotStore } from '../ballot/ballot-store';
import { BallotWall } from '../ballot/ballot-wall';
import { CategoryPage } from '../ballot/category-page';
import { NomineePage } from '../ballot/nominee-page';
import { Films } from '../films/films';
import { WatchedStore } from '../films/watched-store';
import { Everyone } from '../others/everyone';
import { PersonBallot } from '../others/person-ballot';
import { ApprovalNotice } from '../people/approval-notice';
import { Session } from '../session/session';
import { Join } from './join';
import { SignIn } from './sign-in';

/** The app's address. What it shows depends on how far the person has come. */
@Component({
  selector: 'app-start',
  imports: [ApprovalNotice, BallotWall, CategoryPage, Everyone, Films, Join, MatButton, NomineePage, PersonBallot, SignIn, TranslatePipe],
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
        } @else if (tab() === 'ballots') {
          <app-everyone />
        } @else if (person(); as person) {
          <app-person-ballot [person]="person" [me]="state.id" [isAdmin]="state.role === 'admin'" />
        } @else if (opened(); as opened) {
          @if (openedNominee(); as nominee) {
            <app-nominee-page [category]="opened" [nominee]="nominee" />
          } @else {
            <app-category-page [category]="opened" />
          }
        } @else {
          <app-approval-notice />
          <app-ballot-wall [displayName]="state.displayName" [photoUrl]="state.photoUrl" [isApproved]="state.approval === 'approved'" />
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

  /** These come from the address. */
  readonly category = input<string>();
  readonly nominee = input<string>();
  readonly person = input<string>();
  /** Comes from the list of addresses. Without one, it is the Ballot. */
  readonly tab = input<'films' | 'groups' | 'leaderboard' | 'ballots'>();
  /** Only the Films wait for the Watched marks. The Ballot opens without them. */
  protected readonly status = computed(() => (this.tab() === 'films' && this.ballot.status() === 'open' ? this.watched.status() : this.ballot.status()));
  protected readonly opened = computed(() => this.ballot.categories().find(({ id }) => id === this.category()));
  protected readonly openedNominee = computed(() => this.opened()?.nominees.find(({ id }) => id === this.nominee()));

  constructor() {
    this.session.start();
  }

  protected retry(): void {
    for (const store of [this.ballot, this.watched]) if (store.status() === 'failed') store.retry();
  }
}
