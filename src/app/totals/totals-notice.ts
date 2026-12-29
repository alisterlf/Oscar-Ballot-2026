import { Component, DestroyRef, DOCUMENT, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TotalsStore } from './totals-store';

/** How many people the totals of a Category come from, or why they are not here yet. */
@Component({
  selector: 'app-totals-notice',
  imports: [TranslatePipe],
  template: `
    <div role="status">
      @if (store.totals(); as totals) {
        <p>{{ (totals.people === 1 ? 'totals.peopleOne' : 'totals.people') | translate: { people: totals.people } }}</p>
      } @else if (store.notice(); as notice) {
        <p>{{ 'totals.' + notice | translate }}</p>
      }
    </div>
  `,
  styles: `
    p {
      margin-bottom: 18px;
      font-size: 15px;
    }
  `,
})
export class TotalsNotice {
  protected readonly store = inject(TotalsStore);

  constructor() {
    this.store.lookAgain();
    const { defaultView: window } = inject(DOCUMENT);
    const timer = window?.setInterval(() => this.store.lookAgain(), 60_000);
    inject(DestroyRef).onDestroy(() => window?.clearInterval(timer));
  }
}
