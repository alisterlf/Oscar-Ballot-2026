import { Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { BallotStore } from '../ballot/ballot-store';
import { LanguageService } from '../language/language-service';
import { Eye } from './eye';
import { WatchedStore } from './watched-store';

/** Marks a Film as Watched where its poster does something else, or nothing. */
@Component({
  selector: 'app-watched-button',
  imports: [Eye, MatButton, TranslatePipe],
  template: `
    @if (watched.status() === 'open') {
      <button
        matButton
        type="button"
        [attr.aria-pressed]="isWatched()"
        [attr.aria-label]="('films.watched' | translate) + ': ' + title()"
        (click)="watched.mark(film(), !isWatched())"
      >
        <span class="mark">
          <app-eye [closed]="!isWatched()" />
          {{ (isWatched() ? 'films.watched' : 'films.notWatched') | translate }}
        </span>
      </button>
    }
  `,
  styleUrl: './watched-button.scss',
})
export class WatchedButton {
  private readonly ballot = inject(BallotStore);
  private readonly language = inject(LanguageService).current;
  protected readonly watched = inject(WatchedStore);

  /** The id of the Film. */
  readonly film = input.required<string>();

  protected readonly isWatched = computed(() => this.watched.films().has(this.film()));
  protected readonly title = computed(() => this.ballot.films().get(this.film())?.title[this.language()]);
}
