import { afterRenderEffect, Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { WatchedButton } from '../films/watched-button';
import { WatchedCount } from '../films/watched-count';
import { LanguageService } from '../language/language-service';
import type { Category } from '../nominees/nominee-list';
import { namesOf } from '../nominees/nominee-names';
import { PickMark } from '../picks/pick-mark';
import { Poster } from '../posters/poster';
import type { Pick } from './ballot';
import { BallotStore } from './ballot-store';

/** The Nominees of one Category, to pick from. */
@Component({
  selector: 'app-category-page',
  imports: [MatButton, PickMark, Poster, RouterLink, TranslatePipe, WatchedButton, WatchedCount],
  templateUrl: './category-page.html',
  styleUrl: './category-page.scss',
})
export class CategoryPage {
  protected readonly store = inject(BallotStore);
  protected readonly language = inject(LanguageService).current;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  readonly category = input.required<Category>();

  protected readonly picks: { pick: Pick; word: string }[] = [
    { pick: 'prediction', word: 'ballot.prediction' },
    { pick: 'favorite', word: 'ballot.favorite' },
  ];
  protected readonly nominees = computed(() => {
    const { nominates, nominees } = this.category();
    return nominees.map((nominee) => ({
      id: nominee.id,
      film: nominee.film,
      withdrawn: !!nominee.withdrawn,
      ...namesOf(nominates, nominee, this.store.films().get(nominee.film)!, this.language(), this.store.images()),
    }));
  });
  protected readonly picked = computed(() => ({ prediction: this.nameOf('prediction'), favorite: this.nameOf('favorite') }));
  protected readonly next = computed(() => (this.store.canChange() ? this.store.nextUnfinished(this.category().id) : null));

  constructor() {
    // Whoever uses a screen reader hears where they are, also after "Next".
    afterRenderEffect(() => {
      this.category();
      this.heading().nativeElement.focus({ preventScroll: true });
    });
  }

  protected isPicked(pick: Pick, nominee: string): boolean {
    return this.store.pickIn(this.category().id, pick)?.id === nominee;
  }

  /** A second tap takes the pick back. */
  protected choose(pick: Pick, nominee: string): void {
    this.store.change({ category: this.category().id, pick, nominee: this.isPicked(pick, nominee) ? null : nominee });
  }

  private nameOf(pick: Pick): string | undefined {
    const picked = this.store.pickIn(this.category().id, pick);
    return picked ? this.nominees().find(({ id }) => id === picked.id)?.name : undefined;
  }
}
