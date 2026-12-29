import { Component, computed, inject } from '@angular/core';
import { isActive, Router, RouterLink, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BottomBar } from './navigation/bottom-bar';
import { IN_TAB, TABS } from './navigation/tabs';
import { Session } from './session/session';
import { Settings } from './settings/settings';
import { UpdateBar } from './updates/update-bar';
import { WinnersButton } from './winners/winners-button';

@Component({
  selector: 'app-root',
  imports: [BottomBar, RouterLink, RouterOutlet, Settings, TranslatePipe, UpdateBar, WinnersButton],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly tabs = TABS.map(({ path }) => isActive(path, this.router, IN_TAB));

  /** Not in a Category, which has its picks there, nor on the privacy page. */
  protected readonly showsTabs = computed(() => this.session.state().kind === 'joined' && this.tabs.some((isOpen) => isOpen()));
}
