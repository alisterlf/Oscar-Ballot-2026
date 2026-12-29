import { Location } from '@angular/common';
import { afterRenderEffect, Component, computed, ElementRef, inject, input, linkedSignal, resource, viewChild } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle } from '@angular/material/button-toggle';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Backend } from '../backend/backend';
import { same } from '../ballot/ballot';
import { BallotStore } from '../ballot/ballot-store';
import { EDITION } from '../ballot/edition';
import { BackArrow } from '../icons/back-arrow';
import { LanguageService } from '../language/language-service';
import { PickMark } from '../picks/pick-mark';
import { TwoPicks } from '../picks/two-picks';

/** What a list of people says when it opens this page. The phone keeps it with the address. */
export const FROM_LIST = { fromList: true };

/** The Ballot of one person, and how it compares with the own one. The access rules decide who can open it. */
@Component({
  selector: 'app-person-ballot',
  imports: [BackArrow, MatButton, MatButtonToggle, MatIconButton, PickMark, TranslatePipe, TwoPicks],
  templateUrl: './person-ballot.html',
  styleUrl: './person-ballot.scss',
})
export class PersonBallot {
  private readonly backend = inject(Backend);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  protected readonly store = inject(BallotStore);
  protected readonly language = inject(LanguageService).current;

  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  /** Their id, and the one of who is looking. */
  readonly person = input.required<string>();
  readonly me = input.required<string>();
  readonly isAdmin = input.required<boolean>();
  protected readonly isMine = computed(() => this.person() === this.me());

  private readonly opened = resource({
    params: () => ({ person: this.person(), me: this.me() }),
    loader: async ({ params: { person, me } }) => {
      const backend = await this.backend.open();
      const [card, ballot, mine] = await Promise.all([
        backend.readCard(person),
        backend.readBallot(EDITION, person),
        // Another phone may have changed the own one since the app opened here.
        backend.readBallot(EDITION, me),
      ]);
      return card && { ...card, ballot, mine };
    },
  });
  protected readonly theirs = computed(() => (this.opened.hasValue() ? this.opened.value() : null));
  /** Someone who is blocked, or does not exist, looks the same as picks that did not close yet. */
  protected readonly status = computed(() => {
    const error = this.opened.error();
    if (error) return (error as { code?: string }).code === 'permission-denied' ? 'refused' : 'failed';
    if (this.opened.isLoading()) return 'loading';
    return this.theirs() ? 'open' : 'refused';
  });

  /** Only the Admin gets this far then. For anyone else, the clock of the phone is just late. */
  protected readonly isPrivate = computed(() => this.isAdmin() && !this.isMine() && (!this.store.isLocked() || !this.theirs()?.isApproved));
  protected readonly isEmpty = computed(() => {
    const ballot = this.theirs()?.ballot;
    return !ballot || (!Object.keys(ballot.predictions).length && !Object.keys(ballot.favorites).length);
  });

  protected readonly isComparing = linkedSignal({ source: this.person, computation: () => false });
  protected readonly alike = computed(() => {
    const theirs = this.theirs();
    if (!theirs) return { prediction: new Set<string>(), favorite: new Set<string>() };
    const ids = (pick: 'prediction' | 'favorite') => new Set(same(theirs.ballot, theirs.mine, this.store.categories(), pick).map(({ id }) => id));
    return { prediction: ids('prediction'), favorite: ids('favorite') };
  });

  constructor() {
    // Whoever uses a screen reader hears where they are.
    afterRenderEffect(() => this.heading()?.nativeElement.focus({ preventScroll: true }));
  }

  /** The text for one Category, or null when nothing is the same. */
  protected alikeIn(category: string): string | null {
    const [prediction, favorite] = [this.alike().prediction.has(category), this.alike().favorite.has(category)];
    if (prediction && favorite) return 'others.sameBoth';
    return prediction ? 'others.samePrediction' : favorite ? 'others.sameFavorite' : null;
  }

  protected retry(): void {
    this.opened.reload();
  }

  /** Going back, and not to a new page, keeps the list as it was. */
  protected back(): void {
    const state = this.location.getState() as Partial<typeof FROM_LIST> | null;
    if (state?.fromList) this.location.back();
    else this.router.navigate(['/'], { replaceUrl: true });
  }
}
