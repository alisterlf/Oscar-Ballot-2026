import { afterRenderEffect, Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle } from '@angular/material/button-toggle';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { WatchedButton } from '../films/watched-button';
import { WatchedCount } from '../films/watched-count';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import type { Category } from '../nominees/nominee-list';
import { namesOf } from '../nominees/nominee-names';
import { PickMark } from '../picks/pick-mark';
import { Poster } from '../posters/poster';
import { NomineeTotals } from '../totals/nominee-totals';
import { TotalsNotice } from '../totals/totals-notice';
import type { Pick } from './ballot';
import { BallotStore } from './ballot-store';
import { FROM_CATEGORY } from './nominee-page';

/** The Nominees of one Category, to pick from. */
@Component({
  selector: 'app-category-page',
  imports: [BackArrow, MatButton, MatButtonToggle, MatIconButton, NomineeTotals, PickMark, Poster, RouterLink, TotalsNotice, TranslatePipe, WatchedButton, WatchedCount],
  templateUrl: './category-page.html',
  styleUrl: './category-page.scss',
})
export class CategoryPage {
  protected readonly store = inject(BallotStore);
  protected readonly language = inject(LanguageService).current;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  readonly category = input.required<Category>();

  protected readonly fromCategory = FROM_CATEGORY;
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

  protected pickedId(pick: Pick): string | undefined {
    return this.store.pickIn(this.category().id, pick)?.id;
  }

  /** A second tap takes the pick back. */
  protected choose(pick: Pick, nominee: string, button: MatButtonToggle): void {
    const wasPicked = this.pickedId(pick) === nominee;
    // The button turned itself on or off. Only the Ballot decides that, or a pick that was not saved would stay on.
    button.checked = wasPicked;
    this.store.change({ category: this.category().id, pick, nominee: wasPicked ? null : nominee });
  }

  private nameOf(pick: Pick): string | undefined {
    const picked = this.store.pickIn(this.category().id, pick);
    return picked ? this.nominees().find(({ id }) => id === picked.id)?.name : undefined;
  }
}
