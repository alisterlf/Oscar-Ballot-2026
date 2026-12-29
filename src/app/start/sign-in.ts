import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { PickMark } from '../picks/pick-mark';
import { Session } from '../session/session';

/** Says what the app does before asking anyone to sign in. Google asks for that too. */
@Component({
  selector: 'app-sign-in',
  imports: [PickMark, RouterLink, TranslatePipe],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.scss',
})
export class SignIn {
  protected readonly session = inject(Session);
  readonly notice = input<'declined' | 'erased' | 'failed'>();
}
