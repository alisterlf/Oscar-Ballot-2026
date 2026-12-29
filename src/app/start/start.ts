import { Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { BallotStore } from '../ballot/ballot-store';
import { BallotWall } from '../ballot/ballot-wall';
import { CategoryPage } from '../ballot/category-page';
import { NomineePage } from '../ballot/nominee-page';
import { ApprovalNotice } from '../people/approval-notice';
import { Session } from '../session/session';
import { Join } from './join';
import { SignIn } from './sign-in';

/** The app's address. What it shows depends on how far the person has come. */
@Component({
  selector: 'app-start',
  imports: [ApprovalNotice, BallotWall, CategoryPage, Join, MatButton, NomineePage, SignIn, TranslatePipe],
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
        @if (ballot.status() === 'loading') {
          <p class="message" role="status">{{ 'start.loading' | translate }}</p>
        } @else if (ballot.status() === 'failed') {
          <div class="message">
            <p role="alert">{{ 'start.failed' | translate }}</p>
            <button matButton="filled" type="button" (click)="ballot.retry()">{{ 'start.retry' | translate }}</button>
          </div>
        } @else if (opened(); as opened) {
          @if (openedNominee(); as nominee) {
            <app-nominee-page [category]="opened" [nominee]="nominee" />
          } @else {
            <app-category-page [category]="opened" />
          }
        } @else {
          <app-approval-notice />
          <app-ballot-wall [displayName]="state.displayName" [photoUrl]="state.photoUrl" />
        }
      }
    }
  `,
  styles: `
    :host {
      display: block;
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
  protected readonly ballot = inject(BallotStore);

  /** Both come from the address. */
  readonly category = input<string>();
  readonly nominee = input<string>();
  protected readonly opened = computed(() => this.ballot.categories().find(({ id }) => id === this.category()));
  protected readonly openedNominee = computed(() => this.opened()?.nominees.find(({ id }) => id === this.nominee()));

  constructor() {
    this.session.start();
  }
}
