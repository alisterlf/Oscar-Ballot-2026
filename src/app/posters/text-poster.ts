import { Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../language/language-service';
import type { Film } from '../nominees/nominee-list';
import { PosterFont } from './poster-font';
import { POSTER } from './poster-lines';

/** A Film's title or a person's name in large letters, where there is no image. */
@Component({
  selector: 'app-text-poster',
  template: `
    <svg [attr.viewBox]="viewBox" role="img" [attr.aria-label]="text()">
      <rect [attr.width]="size.width" [attr.height]="size.height" [attr.fill]="colors()[0]" />
      @for (line of lines(); track $index) {
        <text x="13" [attr.y]="line.y.toFixed(1)" [attr.font-size]="line.size.toFixed(1)" [attr.fill]="colors()[1]">{{ line.text }}</text>
      }
    </svg>
  `,
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
    }
    svg {
      aspect-ratio: 2 / 3;
    }
    text {
      font-family: var(--condensed);
      font-weight: 800;
    }
  `,
})
export class TextPoster {
  private readonly font = inject(PosterFont);
  private readonly language = inject(LanguageService).current;

  readonly text = input.required<string>();
  readonly colors = input.required<Film['colors']>();

  protected readonly size = POSTER;
  protected readonly viewBox = `0 0 ${POSTER.width} ${POSTER.height}`;
  protected readonly lines = computed(() => (this.font.ready() ? this.font.lines(this.text(), this.language()) : []));
}
