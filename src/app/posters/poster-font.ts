import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import type { Language } from '../language/language';
import { type PosterLine, posterLines } from './poster-lines';

const FONT = '800 100px "Sofia Sans Extra Condensed Variable", "Arial Narrow", sans-serif';

/** Measures the letters of the Text Posters, once the font is there. */
@Injectable({ providedIn: 'root' })
export class PosterFont {
  private readonly document = inject(DOCUMENT);
  private readonly loaded = signal(false);
  private readonly known = new Map<string, PosterLine[]>();
  private ruler?: CanvasRenderingContext2D | null;

  readonly ready = this.loaded.asReadonly();

  constructor() {
    // The font comes in parts, and this text needs the two that have the letters of our titles.
    Promise.resolve(this.document.fonts?.load(FONT, 'AÇĀ'))
      .catch(() => {}) // Without it, the letters are only in another font.
      .then(() => this.loaded.set(true));
  }

  lines(title: string, language: Language): PosterLine[] {
    const key = `${language} ${title}`;
    if (!this.known.has(key)) this.known.set(key, posterLines(title, language, this.widthOf));
    return this.known.get(key)!;
  }

  private readonly widthOf = (text: string): number => {
    if (this.ruler === undefined) this.ruler = this.document.createElement('canvas').getContext('2d');
    if (!this.ruler) return text.length / 3;
    this.ruler.font = FONT;
    return this.ruler.measureText(text).width / 100;
  };
}
