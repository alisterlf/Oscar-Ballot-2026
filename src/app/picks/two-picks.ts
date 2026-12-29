import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { type Ballot, type Pick, pickIn } from '../ballot/ballot';
import { BallotStore } from '../ballot/ballot-store';
import { LanguageService } from '../language/language-service';
import type { Category } from '../nominees/nominee-list';
import { namesOf } from '../nominees/nominee-names';
import { Poster } from '../posters/poster';
import { PickMark } from './pick-mark';

/** What a Ballot has in one Category: the two picks side by side, or one with both marks when they are the same. */
@Component({
  selector: 'app-two-picks',
  imports: [PickMark, Poster, TranslatePipe],
  template: `
    @let prediction = posters().prediction;
    @if (prediction && prediction.id === posters().favorite?.id) {
      <div class="picks same">
        <span class="cdk-visually-hidden">{{ ('ballot.prediction' | translate) + ', ' + ('ballot.favorite' | translate) }}</span>
        <app-poster [poster]="prediction.poster" />
        <div class="both">
          <app-pick-mark pick="prediction" look="plain" />
          <app-pick-mark class="heart" pick="favorite" look="plain" />
        </div>
      </div>
    } @else {
      <div class="picks">
        @for (one of picks; track one.pick) {
          <div class="pick">
            @if (posters()[one.pick]; as picked) {
              <span class="cdk-visually-hidden">{{ one.word | translate }}</span>
              <app-poster [poster]="picked.poster" />
              <app-pick-mark [class.heart]="one.pick === 'favorite'" [pick]="one.pick" look="plain" />
            } @else {
              <div class="none">
                <app-pick-mark [pick]="one.pick" look="outline" />
                <small>{{ one.word | translate }}</small>
              </div>
            }
          </div>
        }
      </div>
    }
  `,
  styleUrl: './two-picks.scss',
})
export class TwoPicks {
  private readonly store = inject(BallotStore);
  private readonly language = inject(LanguageService).current;

  readonly category = input.required<Category>();
  readonly ballot = input.required<Ballot>();

  protected readonly picks: { pick: Pick; word: string }[] = [
    { pick: 'prediction', word: 'ballot.prediction' },
    { pick: 'favorite', word: 'ballot.favorite' },
  ];
  protected readonly posters = computed(() => ({ prediction: this.posterOf('prediction'), favorite: this.posterOf('favorite') }));

  private posterOf(pick: Pick) {
    const nominee = pickIn(this.ballot(), this.category(), pick);
    return nominee && { id: nominee.id, ...namesOf(this.category().nominates, nominee, this.store.films().get(nominee.film)!, this.language(), this.store.images()) };
  }
}
