import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { Session } from '../session/session';
import { Home } from './home';
import { Join } from './join';
import { SignIn } from './sign-in';

/** The app's address. What it shows depends on how far the person has come. */
@Component({
  selector: 'app-start',
  imports: [Home, Join, MatButton, SignIn, TranslatePipe],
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
        <app-home [displayName]="state.displayName" [photoUrl]="state.photoUrl" />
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

  constructor() {
    this.session.start();
  }
}
