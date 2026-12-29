import { Component, computed, input } from '@angular/core';

/** A person's Google photo or, without one, the first letter of their name. For Material's list, which makes it round. */
@Component({
  selector: 'app-avatar',
  template: `
    @if (photoUrl(); as photo) {
      <img [src]="photo" alt="" loading="lazy" referrerpolicy="no-referrer" />
    } @else {
      <span aria-hidden="true">{{ letter() }}</span>
    }
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
      overflow: hidden;
      font-weight: 700;
    }
    img {
      width: 100%;
    }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly photoUrl = input.required<string | null>();
  protected readonly letter = computed(() => [...this.name()][0]?.toUpperCase());
}
