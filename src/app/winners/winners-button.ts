import { Component, computed, inject } from '@angular/core';
import { MatFabAnchor } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BallotStore } from '../ballot/ballot-store';
import { WinnersStore } from './winners-store';

/** On the night, leads the Admin and the Scorekeepers from their own screens to the Winners. */
@Component({
  selector: 'app-winners-button',
  imports: [MatFabAnchor, RouterLink, TranslatePipe],
  template: `
    @if (shows()) {
      <a matFab extended routerLink="/admin/winners">{{ (winners.problem() ? 'winners.check' : 'winners.enter') | translate }}</a>
    }
  `,
  styleUrl: './winners-button.scss',
})
export class WinnersButton {
  private readonly ballot = inject(BallotStore);
  protected readonly winners = inject(WinnersStore);

  protected readonly shows = computed(() => this.winners.role() && this.ballot.isLocked());
}
