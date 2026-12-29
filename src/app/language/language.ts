export const LANGUAGES = ['pt-BR', 'en-US'] as const;
export type Language = (typeof LANGUAGES)[number];

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language);
}

/** The language a person chose before, or else the one closest to their phone's first language. */
export function chooseLanguage(saved: string | null, phone: readonly string[]): Language {
  if (isLanguage(saved)) return saved;
  return /^pt\b/i.test(phone[0] ?? '') ? 'pt-BR' : 'en-US';
}
