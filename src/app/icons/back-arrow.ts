import { Component } from '@angular/core';

/** For Material's icon button, which sets the size and the color. */
@Component({
  selector: 'app-back-arrow',
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M20 12H5M11 5.5 4.5 12l6.5 6.5" />
    </svg>
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class BackArrow {}
