import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { readSetting, saveSetting } from '../device/device-storage';
import { chooseLanguage, Language } from './language';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  private readonly language = signal(chooseLanguage(readSetting('language'), navigator.languages));

  readonly current = this.language.asReadonly();

  /** Loads the texts, so that the first screen never shows without them. */
  start(): Promise<void> {
    return this.show(this.language());
  }

  async choose(language: Language): Promise<void> {
    saveSetting('language', language);
    await this.show(language);
  }

  private async show(language: Language): Promise<void> {
    await firstValueFrom(this.translate.use(language));
    this.language.set(language);
    this.document.documentElement.lang = language;
  }
}
