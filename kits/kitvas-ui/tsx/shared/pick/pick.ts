// Pure helpers of the pick fields: a time, a rating and a colour.

const pad = (n: number): string => String(n).padStart(2, '0');
const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n));

/** The minutes of the day of an `HH:MM` time. */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}

export const fromMinutes = (total: number): string =>
  `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;

/** Whether a minute of the day lies inside `min` and `max` (both `HH:MM`, both optional). */
export function inRange(total: number, min?: string, max?: string): boolean {
  return (
    (min === undefined || total >= toMinutes(min)) && (max === undefined || total <= toMinutes(max))
  );
}

/** `930`, `9:30`, `9.30 pm` and `21:05` become `HH:MM`; anything else is `null`. */
export function parseTime(text: string): string | null {
  const found = /^(\d{1,2})(?:[:.]?(\d{2}))?\s*(?:([ap])\.?m\.?)?$/.exec(text.trim().toLowerCase());
  if (!found) return null;
  const hours = Number(found[1]);
  const minutes = Number(found[2] ?? 0);
  const period = found[3];
  if (minutes > 59) return null;
  if (period === undefined) return hours > 23 ? null : fromMinutes(hours * 60 + minutes);
  if (hours < 1 || hours > 12) return null;
  return fromMinutes(((hours % 12) + (period === 'p' ? 12 : 0)) * 60 + minutes);
}

/** The text of a time on a 24 or a 12 hour clock. */
export function formatTime(time: string, clock: 24 | 12): string {
  if (clock === 24) return time;
  const total = toMinutes(time);
  const hours = Math.floor(total / 60);
  return `${hours % 12 || 12}:${pad(total % 60)} ${hours < 12 ? 'AM' : 'PM'}`;
}

/** Which part the caret is in: before the colon is the hour, after it the minute. */
export function partAt(text: string, caret: number): 'hour' | 'minute' {
  const colon = text.indexOf(':');
  return colon === -1 || caret <= colon ? 'hour' : 'minute';
}

/** One step up (`1`) or down (`-1`) of the hour or the minute; the day wraps and `min` and `max` hold. */
export function stepTime(
  time: string,
  part: 'hour' | 'minute',
  direction: 1 | -1,
  step: number,
  min?: string,
  max?: string,
): string {
  const moved = (toMinutes(time) + direction * (part === 'hour' ? 60 : step) + 1440) % 1440;
  const low = min === undefined ? 0 : toMinutes(min);
  const high = max === undefined ? 1439 : toMinutes(max);
  return fromMinutes(clamp(moved, low, high));
}

/** The minutes a column offers: every `step` of the hour. */
export function minuteSteps(step: number): number[] {
  const steps: number[] = [];
  for (let minute = 0; minute < 60; minute += step) steps.push(minute);
  return steps;
}

/** The share of star number `index` (from 0) a value fills, in tenths. */
export const starFill = (value: number, index: number): number =>
  Math.round(clamp(value - index, 0, 1) * 10) / 10;

export const ratingText = (value: number, max: number): string =>
  `${Number(value.toFixed(1))} of ${max}`;

/** The value an arrow key gives; `null` for a key that does not move it. */
export function nextRating(value: number, key: string, max: number): number | null {
  if (key === 'ArrowRight' || key === 'ArrowUp') return Math.min(max, value + 1);
  if (key === 'ArrowLeft' || key === 'ArrowDown') return Math.max(1, value - 1);
  return null;
}

export type Hsv = readonly [hue: number, saturation: number, brightness: number];

const hex2 = (n: number): string => Math.round(n).toString(16).padStart(2, '0');

export const hexOf = (red: number, green: number, blue: number): string =>
  `#${hex2(red)}${hex2(green)}${hex2(blue)}`;

/** `#rrggbb` as its three channels. */
export const channelsOf = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** Hue 0 to 360, saturation and brightness 0 to 100. */
export function hsvToHex([hue, saturation, brightness]: Hsv): string {
  const s = saturation / 100;
  const v = brightness / 100;
  const channel = (n: number): number => {
    const k = (n + hue / 60) % 6;
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return hexOf(channel(5), channel(3), channel(1));
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = channelsOf(hex);
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const top = Math.max(red, green, blue);
  const delta = top - Math.min(red, green, blue);
  let hue = 0;
  if (delta > 0) {
    if (top === red) hue = ((green - blue) / delta) % 6;
    else if (top === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
  }
  return [
    Math.round((hue * 60 + 360) % 360),
    Math.round(top === 0 ? 0 : (delta / top) * 100),
    Math.round(top * 100),
  ];
}

/** `#abc`, `abc`, `#aabbcc` and `rgb(1, 2, 3)` become `#rrggbb`; anything else is `null`. */
export function parseColor(text: string): string | null {
  const plain = text.trim().toLowerCase();
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(plain);
  if (rgb) {
    const [red, green, blue] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    return Math.max(red, green, blue) > 255 ? null : hexOf(red, green, blue);
  }
  const digits = plain.startsWith('#') ? plain.slice(1) : plain;
  if (/^[0-9a-f]{3}$/.test(digits)) return `#${[...digits].map((c) => c + c).join('')}`;
  return /^[0-9a-f]{6}$/.test(digits) ? `#${digits}` : null;
}
