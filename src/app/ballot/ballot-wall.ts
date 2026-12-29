import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle } from '@angular/material/button-toggle';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../language/language-service';
import type { Category } from '../nominees/nominee-list';
import { TwoPicks } from '../picks/two-picks';
import { BallotStore } from './ballot-store';
import { EDITION, TRIAL } from './edition';

/** What the wall can show alone: the Categories with something missing, or the ones where the two picks differ. */
type Filter = 'left' | 'different';

/** Every Category, with the two picks side by side. */
@Component({
  selector: 'app-ballot-wall',
  imports: [MatButton, MatButtonToggle, RouterLink, TranslatePipe, TwoPicks],
  templateUrl: './ballot-wall.html',
  styleUrl: './ballot-wall.scss',
})
export class BallotWall {
  protected readonly store = inject(BallotStore);
  protected readonly language = inject(LanguageService).current;

  protected readonly isTrial = EDITION === TRIAL;

  readonly displayName = input.required<string>();
  readonly photoUrl = input.required<string | null>();
  readonly isApproved = input.required<boolean>();

  protected readonly filters = computed(() => ({ left: this.store.canChange() ? this.store.unfinished() : [], different: this.store.different() }));
  /** Goes back to every Category by itself once there is nothing to show. */
  protected readonly only = linkedSignal<Record<Filter, Category[]>, Filter | null>({
    source: this.filters,
    computation: (filters, before) => (before?.value && filters[before.value].length ? before.value : null),
  });

  protected readonly categories = computed(() => {
    const only = this.only();
    return only ? this.filters()[only] : this.store.categories();
  });

  protected readonly countdown = computed(() => {
    const left = this.store.timeLeft();
    return left && new Intl.NumberFormat(this.language(), { style: 'unit', unit: left.unit, unitDisplay: 'long' }).format(left.count);
  });
  protected readonly lock = computed(() => {
    const lock = this.store.lock();
    return lock && new Intl.DateTimeFormat(this.language(), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(lock);
  });
}
