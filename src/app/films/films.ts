import { Component, computed, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { BallotStore } from '../ballot/ballot-store';
import { LanguageService } from '../language/language-service';
import { Poster } from '../posters/poster';
import { Eye } from './eye';
import { WatchedStore } from './watched-store';

/** Every Film of the Edition, to mark the ones the person has watched. */
@Component({
  selector: 'app-films',
  imports: [Eye, MatButton, Poster, TranslatePipe],
  templateUrl: './films.html',
  styleUrl: './films.scss',
})
export class Films {
  private readonly ballot = inject(BallotStore);
  private readonly language = inject(LanguageService).current;
  protected readonly watched = inject(WatchedStore);

  /** The ones with the most Nominees first. */
  protected readonly films = computed(() => {
    const nominees = this.ballot.categories().flatMap(({ nominees }) => nominees);
    return [...this.ballot.films().values()]
      .map(({ id, title, colors }) => ({
        id,
        title: title[this.language()],
        nominees: nominees.filter(({ film }) => film === id).length,
        poster: { text: title[this.language()], colors, image: this.ballot.images()?.films[id] },
      }))
      .sort((a, b) => b.nominees - a.nominees || a.title.localeCompare(b.title, this.language()));
  });
  protected readonly count = computed(() => this.films().filter(({ id }) => this.watched.films().has(id)).length);
}
