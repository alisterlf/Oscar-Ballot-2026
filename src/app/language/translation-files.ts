import { Injectable } from '@angular/core';
import { TranslateLoader, TranslationObject } from '@ngx-translate/core';
import { from, Observable } from 'rxjs';

/** Reads the texts of one language from public/i18n. */
@Injectable()
export class TranslationFiles implements TranslateLoader {
  getTranslation(language: string): Observable<TranslationObject> {
    return from(this.read(language));
  }

  private async read(language: string): Promise<TranslationObject> {
    const response = await fetch(`/i18n/${language}.json`);
    if (!response.ok) throw new Error(`No texts for ${language}: ${response.status}`);
    return response.json();
  }
}
