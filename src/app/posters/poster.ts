import { Component, computed, input, linkedSignal } from '@angular/core';
import type { Film } from '../nominees/nominee-list';
import { imageAddress } from './images';
import { TextPoster } from './text-poster';

export interface PosterOf {
  /** The Film's title or the person's name. */
  text: string;
  colors: Film['colors'];
  /** As saved in the image addresses, when TMDB has one. */
  image?: string;
}

/**
 * The only way an image reaches a screen. TMDB may not allow changes to its images, so each one is whole: never
 * cropped, rounded, tinted or covered. Without one, or when it does not load, there is a Text Poster.
 */
@Component({
  selector: 'app-poster',
  imports: [TextPoster],
  template: `
    @if (address(); as address) {
      <img [src]="address" [alt]="poster().text" loading="lazy" referrerpolicy="no-referrer" (error)="broken.set(true)" />
    } @else {
      <app-text-poster [text]="poster().text" [colors]="poster().colors" />
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      aspect-ratio: 2 / 3;
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: 50% 100%;
    }
  `,
})
export class Poster {
  readonly poster = input.required<PosterOf>();
  protected readonly broken = linkedSignal({ source: () => this.poster().image, computation: () => false });
  protected readonly address = computed(() => {
    const { image } = this.poster();
    return image && !this.broken() ? imageAddress(image) : null;
  });
}
