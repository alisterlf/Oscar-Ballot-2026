import { Component, input } from '@angular/core';

/** How Watched looks everywhere. */
@Component({
  selector: 'app-eye',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 12C4.6 7.9 8 5.8 12 5.8s7.4 2.1 9.5 6.2c-2.1 4.1-5.5 6.2-9.5 6.2S4.6 16.1 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
      @if (closed()) {
        <path d="M4.5 3.5l15 17" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
      width: 20px;
      height: 20px;
    }
    svg {
      display: block;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Eye {
  /** For a Film that the person has not watched. */
  readonly closed = input(false);
}
