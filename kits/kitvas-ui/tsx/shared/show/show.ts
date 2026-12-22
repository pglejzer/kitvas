/** The first `max` people stand in the row; the rest become one "+n". */
export function splitPeople<T>(people: readonly T[], max: number): { shown: T[]; rest: T[] } {
  return { shown: people.slice(0, max), rest: people.slice(max) };
}

/** A position of the line of `Compare`, held between 0 and 100. */
export const clampPercent = (value: number): number =>
  Math.round(Math.min(100, Math.max(0, value)));

/** A run that is quick at the start and slows toward its end; 0 and 1 map to themselves. */
export const easeOut = (progress: number): number => 1 - (1 - progress) ** 3;

/**
 * The text of a number on its way to `last`. Where the last value is whole and the format sets no
 * fraction digits, the running numbers are whole too, so no digit past the point flickers.
 */
export function countText(
  value: number,
  last: number,
  locale: string,
  format: Intl.NumberFormatOptions | undefined,
  prefix: string,
  suffix: string,
): string {
  const options = Number.isInteger(last) ? { maximumFractionDigits: 0, ...format } : format;
  return `${prefix}${new Intl.NumberFormat(locale, options).format(value)}${suffix}`;
}
