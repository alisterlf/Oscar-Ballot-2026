import { Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { IN_TAB, TABS } from './tabs';

/**
 * Leads to the four parts of the app. Angular Material has no bottom navigation bar, and its tab bar has a space around
 * each name that no token changes, too wide for four names on a phone. So these are its buttons, in a row.
 */
@Component({
  selector: 'app-bottom-bar',
  imports: [MatButton, RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <nav [attr.aria-label]="'tabs.label' | translate">
      @for (tab of tabs; track tab.path) {
        <a matButton [routerLink]="tab.path" routerLinkActive ariaCurrentWhenActive="page" [routerLinkActiveOptions]="inTab">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="tab.icon" /></svg>
          {{ tab.word | translate }}
        </a>
      }
    </nav>
  `,
  styleUrl: './bottom-bar.scss',
})
export class BottomBar {
  protected readonly tabs = TABS;
  protected readonly inTab = IN_TAB;
}
