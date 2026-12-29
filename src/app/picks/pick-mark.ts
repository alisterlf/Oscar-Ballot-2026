import { Component, computed, input } from '@angular/core';

function wreath(count: number, step: number) {
  return Array.from({ length: count }, (_, index) => {
    const angle = 112 + index * step;
    const x = (50 + 38 * Math.cos((angle * Math.PI) / 180)).toFixed(1);
    const y = (50 + 38 * Math.sin((angle * Math.PI) / 180)).toFixed(1);
    return { x, y, turn: `rotate(${angle + 62} ${x} ${y})` };
  });
}

const LAUREL = { leaves: wreath(7, 21), rx: 8.4, ry: 3.7 };
/** Fewer and thicker leaves, to read well at the size of a line of text. */
const SMALL_LAUREL = { leaves: wreath(4, 38), rx: 15, ry: 7.5 };

/** How the two picks look everywhere: laurels for the Prediction, a heart for the Favorite. */
@Component({
  selector: 'app-pick-mark',
  template: `
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
      @if (isPrediction()) {
        @for (side of ['', 'translate(100) scale(-1 1)']; track side) {
          <g [attr.transform]="side || null">
            @for (leaf of laurel().leaves; track leaf.turn) {
              <ellipse [attr.cx]="leaf.x" [attr.cy]="leaf.y" [attr.rx]="laurel().rx" [attr.ry]="laurel().ry" [attr.transform]="leaf.turn" />
            }
          </g>
        }
        @if (look() !== 'disc') {
          <text x="50" y="67" text-anchor="middle" font-size="50" font-weight="900">1</text>
        }
      } @else {
        <path d="M50 82 C20 60 14 46 14 36 C14 24 23 17 32 17 C40 17 46 21 50 28 C54 21 60 17 68 17 C77 17 86 24 86 36 C86 46 80 60 50 82 Z" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
    }
    svg {
      width: 100%;
    }
    text {
      font-family: var(--condensed);
    }
    :host(.disc) {
      border-radius: 50%;
      background: #fff;
      color: #111316;
    }
    :host(.disc) svg {
      width: 82%;
    }
    :host(.disc.favorite) {
      background: #d3122a;
      color: #fff;
    }
    :host(.disc.favorite) svg {
      width: 56%;
    }
    :host(.outline.favorite) path {
      fill: none;
      stroke: currentColor;
      stroke-width: 9;
    }
  `,
  host: { '[class]': 'look()', '[class.favorite]': '!isPrediction()' },
})
export class PickMark {
  readonly pick = input.required<'prediction' | 'favorite'>();
  /** On a disc of its own, in the color of the text around it, or as something still to be picked. */
  readonly look = input<'disc' | 'plain' | 'outline'>('disc');
  protected readonly isPrediction = computed(() => this.pick() === 'prediction');
  protected readonly laurel = computed(() => (this.look() === 'disc' ? LAUREL : SMALL_LAUREL));
}
