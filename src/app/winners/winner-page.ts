import { Location } from '@angular/common';
import { afterRenderEffect, Component, computed, effect, ElementRef, inject, input, linkedSignal, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle } from '@angular/material/button-toggle';
import { MatListModule, type MatSelectionListChange } from '@angular/material/list';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BackArrow } from '../icons/back-arrow';
import { Poster } from '../posters/poster';
import { Session } from '../session/session';
import { sameWinners } from './sent';
import { WinnersStore } from './winners-store';

/** What the grid says when it opens this page. The phone keeps it with the address. */
export const FROM_GRID = { fromGrid: true };

const GRID = '/admin/winners';

/** The Nominees of one Category. Tapping the Winner goes back to the grid, where it can still be undone. */
@Component({
  selector: 'app-winner-page',
  imports: [BackArrow, MatButton, MatButtonToggle, MatIconButton, MatListModule, Poster, TranslatePipe],
  templateUrl: './winner-page.html',
  styleUrl: './winner-page.scss',
})
export class WinnerPage {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  protected readonly store = inject(WinnersStore);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  /** Its id, from the address. */
  readonly category = input.required<string>();

  protected readonly opened = computed(() => (this.store.role() && this.store.isLocked() ? this.store.categories().find(({ id }) => id === this.category()) : undefined));
  /** The same list while nothing changed in this Category, so that a Winner in another one does not undo half a tie. */
  private readonly winners = computed(() => this.opened()?.winners ?? [], { equal: sameWinners });
  protected readonly tie = linkedSignal(() => this.winners().length > 1);
  protected readonly chosen = linkedSignal(() => this.winners());
  protected readonly hint = computed(() => {
    if (this.tie()) return ['winners.tieBoth', 'winners.tieOther', 'winners.tieChange'][this.chosen().length];
    return this.winners().length ? 'winners.change' : 'winners.tap';
  });

  constructor() {
    inject(Session).start();
    // Whoever uses a screen reader hears where they are.
    afterRenderEffect(() => this.heading()?.nativeElement.focus({ preventScroll: true }));
    // The grid says why there is nothing to choose here.
    effect(() => {
      if (this.store.role() && this.store.status() !== 'loading' && !this.opened()) this.router.navigate([GRID], { replaceUrl: true });
    });
  }

  /** The list only says this for a tap, unlike its options, which also say it when they open already selected. */
  protected choose({ options: [option] }: MatSelectionListChange): void {
    const nominee: string = option.value;
    const others = this.tie() ? this.chosen().filter((one) => one !== nominee) : [];
    this.chosen.set(option.selected ? [...others, nominee] : others);
    if (this.chosen().length === (this.tie() ? 2 : 1)) this.enter(this.chosen());
  }

  protected enter(winners: string[]): void {
    this.store.enter({ category: this.category(), winners });
    this.back();
  }

  /** Going back, and not to a new page, keeps the place in the grid. */
  protected back(): void {
    const state = this.location.getState() as Partial<typeof FROM_GRID> | null;
    if (state?.fromGrid) this.location.back();
    else this.router.navigate([GRID], { replaceUrl: true });
  }
}
