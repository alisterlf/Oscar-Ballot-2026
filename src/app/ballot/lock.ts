const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface TimeLeft {
  count: number;
  unit: 'day' | 'hour' | 'minute';
}

/** The same five minutes are in firestore.rules, which is what really refuses a late change. */
export function lockOf(ceremony: Date): Date {
  return new Date(ceremony.getTime() - 5 * MINUTE);
}

/** In whole units, so it never promises more time than there is. Null once the Lock has passed. */
export function timeLeft(lock: Date, now: Date): TimeLeft | null {
  const left = lock.getTime() - now.getTime();
  if (left <= 0) return null;
  if (left >= DAY) return { count: Math.floor(left / DAY), unit: 'day' };
  if (left >= HOUR) return { count: Math.floor(left / HOUR), unit: 'hour' };
  return { count: Math.max(1, Math.floor(left / MINUTE)), unit: 'minute' };
}
