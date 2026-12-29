/** The same limit is in firestore.rules. */
export const DISPLAY_NAME_MAX = 30;

/** The name as it will be saved, or null when it cannot be used. */
export function toDisplayName(typed: string): string | null {
  const name = typed.trim().replace(/\s+/g, ' ');
  return name && name.length <= DISPLAY_NAME_MAX ? name : null;
}
