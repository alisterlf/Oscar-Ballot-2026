import { Injectable } from '@angular/core';
import type { FirebaseBackend } from './firebase-backend';

/** Loads Firebase only when a screen needs it, so the privacy page opens without it. */
@Injectable({ providedIn: 'root' })
export class Backend {
  private opened?: Promise<FirebaseBackend>;

  open(): Promise<FirebaseBackend> {
    this.opened ??= import('./firebase-backend')
      .then(({ FirebaseBackend }) => FirebaseBackend.open())
      .catch((error) => {
        this.opened = undefined;
        throw error;
      });
    return this.opened;
  }
}
