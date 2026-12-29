import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { readSetting, saveSetting } from '../device/device-storage';

export type Theme = 'system' | 'light' | 'dark';

/** The script in index.html applies the saved theme before the first paint. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly theme = signal<Theme>(savedTheme());

  readonly current = this.theme.asReadonly();

  choose(theme: Theme): void {
    this.theme.set(theme);
    saveSetting('theme', theme === 'system' ? null : theme);
    const meta = this.document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (meta) meta.content = theme === 'system' ? 'light dark' : theme;
  }
}

function savedTheme(): Theme {
  const saved = readSetting('theme');
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}
