import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { MatButtonToggle } from '@angular/material/button-toggle';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../language/language-service';
import type { Category, Nominee } from '../nominees/nominee-list';
import { namesOf } from '../nominees/nominee-names';
import { PickMark } from '../picks/pick-mark';
import { Poster } from '../posters/poster';
import type { Pick } from './ballot';
import { BallotStore } from './ballot-store';

/** Every Category, with the two picks side by side. */
@Component({
  selector: 'app-ballot-wall',
  imports: [MatButtonToggle, PickMark, Poster, RouterLink, TranslatePipe],
  templateUrl: './ballot-wall.html',
  styleUrl: './ballot-wall.scss',
})
export class BallotWall {
  protected readonly store = inject(BallotStore);
  protected readonly language = inject(LanguageService).current;

  readonly displayName = input.required<string>();
  readonly photoUrl = input.required<string | null>();

  protected readonly picks: { pick: Pick; word: string }[] = [
    { pick: 'prediction', word: 'ballot.prediction' },
    { pick: 'favorite', word: 'ballot.favorite' },
  ];
  protected readonly left = computed(() => this.store.unfinished().length);
  /** Goes back to every Category by itself once nothing is missing. */
  protected readonly onlyLeft = linkedSignal<number, boolean>({ source: this.left, computation: (left, before) => left > 0 && !!before?.value });

  protected readonly tiles = computed(() =>
    (this.onlyLeft() ? this.store.unfinished() : this.store.categories()).map((category) => ({
      id: category.id,
      name: category.name[this.language()],
      prediction: this.named(category, this.store.pickIn(category.id, 'prediction')),
      favorite: this.named(category, this.store.pickIn(category.id, 'favorite')),
    })),
  );

  protected readonly countdown = computed(() => {
    const left = this.store.timeLeft();
    return left && new Intl.NumberFormat(this.language(), { style: 'unit', unit: left.unit, unitDisplay: 'long' }).format(left.count);
  });
  protected readonly lock = computed(() => {
    const lock = this.store.lock();
    return lock && new Intl.DateTimeFormat(this.language(), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(lock);
  });

  private named(category: Category, nominee: Nominee | null) {
    return nominee && { id: nominee.id, ...namesOf(category.nominates, nominee, this.store.films().get(nominee.film)!, this.language(), this.store.images()) };
  }
}
