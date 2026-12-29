import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { Category } from '../nominees/nominee-list';
import { WatchedStore } from './watched-store';

/** How many Films of a Category the person has watched. Two Nominees from one Film count once. */
@Component({
  selector: 'app-watched-count',
  imports: [TranslatePipe],
  template: `
    @if (watched.status() === 'open') {
      {{ 'films.watchedInCategory' | translate: { watched: count(), films: films().size } }}
    }
  `,
})
export class WatchedCount {
  protected readonly watched = inject(WatchedStore);

  readonly category = input.required<Category>();

  protected readonly films = computed(() => new Set(this.category().nominees.map(({ film }) => film)));
  protected readonly count = computed(() => [...this.films()].filter((film) => this.watched.films().has(film)).length);
}
