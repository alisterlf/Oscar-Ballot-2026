import { Component, computed, inject, input } from '@angular/core';
import { MatProgressBar } from '@angular/material/progress-bar';
import { TranslatePipe } from '@ngx-translate/core';
import { LISTS, type Pick } from '../ballot/ballot';
import { PickMark } from '../picks/pick-mark';
import { TotalsStore } from './totals-store';

/** How many people picked one Nominee, as Prediction and as Favorite. The bars are the share of everyone who picked something. */
@Component({
  selector: 'app-nominee-totals',
  imports: [MatProgressBar, PickMark, TranslatePipe],
  template: `
    @for (one of counted(); track one.pick) {
      <p [class]="one.pick">
        <app-pick-mark [pick]="one.pick" look="plain" />
        <!-- The text beside it says the same. -->
        <mat-progress-bar [value]="one.share" aria-hidden="true" />
        <span>{{ 'totals.' + one.pick + (one.count === 1 ? 'One' : '') | translate: { count: one.count } }}</span>
      </p>
    }
  `,
  styleUrl: './nominee-totals.scss',
})
export class NomineeTotals {
  private readonly store = inject(TotalsStore);

  /** Their ids. */
  readonly category = input.required<string>();
  readonly nominee = input.required<string>();

  protected readonly counted = computed(() => {
    const totals = this.store.totals();
    if (!totals) return [];
    return (['prediction', 'favorite'] satisfies Pick[]).map((pick) => {
      const count = totals[LISTS[pick]][this.category()]?.[this.nominee()] ?? 0;
      return { pick, count, share: totals.people ? (100 * count) / totals.people : 0 };
    });
  });
}
