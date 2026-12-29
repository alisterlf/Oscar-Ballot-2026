import { Component, computed, input } from '@angular/core';

const LEAVES = Array.from({ length: 7 }, (_, index) => {
  const angle = 112 + index * 21;
  const x = 50 + 38 * Math.cos((angle * Math.PI) / 180);
  const y = 50 + 38 * Math.sin((angle * Math.PI) / 180);
  return { x: x.toFixed(1), y: y.toFixed(1), turn: `rotate(${angle + 62} ${x.toFixed(1)} ${y.toFixed(1)})` };
});

/** How the two picks look everywhere: laurels for the Prediction, a heart for the Favorite. */
@Component({
  selector: 'app-pick-mark',
  template: `
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
      @if (isPrediction()) {
        @for (side of ['', 'translate(100) scale(-1 1)']; track side) {
          <g [attr.transform]="side || null">
            @for (leaf of leaves; track leaf.turn) {
              <ellipse [attr.cx]="leaf.x" [attr.cy]="leaf.y" rx="8.4" ry="3.7" [attr.transform]="leaf.turn" />
            }
          </g>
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
      border-radius: 50%;
      background: #fff;
      color: #111316;
    }
    :host(.favorite) {
      background: #d3122a;
      color: #fff;
    }
    svg {
      width: 82%;
    }
    :host(.favorite) svg {
      width: 56%;
    }
  `,
  host: { '[class.favorite]': '!isPrediction()' },
})
export class PickMark {
  readonly pick = input.required<'prediction' | 'favorite'>();
  protected readonly isPrediction = computed(() => this.pick() === 'prediction');
  protected readonly leaves = LEAVES;
}
