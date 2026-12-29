export const GROUP_NAME_MAX = 40;

/** The name as it will be saved, or null when it cannot be used. The server uses it too. */
export function toGroupName(typed: string): string | null {
  const name = typed.trim().replace(/\s+/g, ' ');
  return name && name.length <= GROUP_NAME_MAX ? name : null;
}
