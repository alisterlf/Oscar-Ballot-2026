import { Location } from '@angular/common';
import { afterRenderEffect, Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import { linksOf } from '../nominees/nominee-links';
import type { Category, Nominee } from '../nominees/nominee-list';
import { namesOf } from '../nominees/nominee-names';
import { Poster } from '../posters/poster';
import { BallotStore } from './ballot-store';

/** What the Category page says when it opens this one. The phone keeps it with the address. */
export const FROM_CATEGORY = { fromCategory: true };

/** The Film and everyone credited, with links. It covers the whole screen, so nothing darkens an image behind it. */
@Component({
  selector: 'app-nominee-page',
  imports: [BackArrow, MatIconButton, MatListModule, Poster, TranslatePipe],
  templateUrl: './nominee-page.html',
  styleUrl: './nominee-page.scss',
})
export class NomineePage {
  private readonly store = inject(BallotStore);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  protected readonly language = inject(LanguageService).current;
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  readonly category = input.required<Category>();
  readonly nominee = input.required<Nominee>();

  private readonly film = computed(() => this.store.films().get(this.nominee().film)!);
  protected readonly names = computed(() => namesOf(this.category().nominates, this.nominee(), this.film(), this.language(), this.store.images()));
  protected readonly links = computed(() => linksOf(this.category().nominates, this.nominee(), this.film(), this.language()));

  constructor() {
    // Whoever uses a screen reader hears where they are.
    afterRenderEffect(() => this.heading().nativeElement.focus({ preventScroll: true }));
  }

  /** Going back, and not to a new page, keeps the place in the list of Nominees. */
  protected back(): void {
    const state = this.location.getState() as Partial<typeof FROM_CATEGORY> | null;
    if (state?.fromCategory) this.location.back();
    else this.router.navigate(['/category', this.category().id], { replaceUrl: true });
  }
}
