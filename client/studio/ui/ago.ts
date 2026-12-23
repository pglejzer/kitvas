// How long ago something was made, as data and as words: "now", "2 min", "3 h", "4 d".

import { text } from '../edit/texts.ts';

export type Ago = { unit: 'now' | 'min' | 'hour' | 'day'; n: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long before `now` something was made: "now", then minutes, hours and days. */
export function agoOf(at: number, now: number): Ago {
  const span = Math.max(0, now - at);
  if (span < MINUTE) return { unit: 'now', n: 0 };
  if (span < HOUR) return { unit: 'min', n: Math.floor(span / MINUTE) };
  if (span < DAY) return { unit: 'hour', n: Math.floor(span / HOUR) };
  return { unit: 'day', n: Math.floor(span / DAY) };
}

/** `agoOf` in the page's words. */
export function agoWords(at: number, now: number): string {
  const { unit, n } = agoOf(at, now);
  return text(`changes.ago.${unit}`, { n });
}
