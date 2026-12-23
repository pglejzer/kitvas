// The pure part of the charts: where things stand and which labels stay. All places are fractions
// from 0 to 1 across or up the plot, so the drawing needs no measuring.

export type ChartTone = 'accent' | 'neutral' | 'good' | 'review' | 'fix';
export type ChartSize = 'sm' | 'md' | 'lg';

/** A bar chart with more bars than this shows a value only on the current and the highest bar. */
export const MANY_BARS = 7;

/** How far along the plot a point stands; one point stands in the middle. */
export const across = (index: number, count: number): number =>
  count <= 1 ? 0.5 : index / (count - 1);

/** How high a value stands between the lowest and the highest; flat data stands in the middle. */
export const height = (value: number, min: number, max: number): number =>
  max === min ? 0.5 : (value - min) / (max - min);

/** The ends of a scale over the values and a level; `from` wins for the lowest. */
export const rangeOf = (
  values: number[],
  from?: number,
  level?: number,
): { min: number; max: number } => {
  const all = level === undefined ? values : [...values, level];
  return { min: from ?? Math.min(...all), max: Math.max(...all) };
};

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** How high a bar stands over the base at 0; a chart of nothing but zeros has bars of no height. */
export const barHeight = (value: number, top: number): number => (top > 0 ? clamp(value / top) : 0);

/** The point nearest to a place across the plot. */
export const nearestPoint = (place: number, count: number): number =>
  Math.round(clamp(place) * (count - 1));

/** The bar under a place across the plot. */
export const barAt = (place: number, count: number): number =>
  Math.min(count - 1, Math.floor(clamp(place) * count));

/** The lowest, middle and highest value of the scale, with their height. */
export const scaleLines = (min: number, max: number): { at: number; value: number }[] => [
  { at: 0, value: min },
  { at: 0.5, value: (min + max) / 2 },
  { at: 1, value: max },
];

const round = (value: number): number => Number(value.toFixed(2));

/** The line through the points in a box of 100 by 100, the top of the box the highest value. */
export function linePath(values: number[], min: number, max: number): string {
  return values
    .map((value, index) => {
      const x = round(across(index, values.length) * 100);
      const y = round((1 - height(value, min, max)) * 100);
      return `${index === 0 ? 'M' : 'L'}${x} ${y}`;
    })
    .join(' ');
}

/** The same line closed down to the base of the box, to fill under it. */
export function areaPath(values: number[], min: number, max: number): string {
  const first = round(across(0, values.length) * 100);
  const last = round(across(values.length - 1, values.length) * 100);
  return `${linePath(values, min, max)} L${last} 100 L${first} 100 Z`;
}

/** The area under the line as the points of a `clip-path: polygon(…)`, in percent of the plot. */
export function areaClip(values: number[], min: number, max: number): string {
  const edge = (x: number, y: number) => `${round(x * 100)}% ${round(y * 100)}%`;
  const top = values.map((value, index) =>
    edge(across(index, values.length), 1 - height(value, min, max)),
  );
  const first = edge(across(0, values.length), 1);
  const last = edge(across(values.length - 1, values.length), 1);
  return `polygon(${[...top, last, first].join(', ')})`;
}

/** An element id made safe for `url(#…)`: only letters, digits, `_` and `-` stay. */
export const safeId = (id: string): string => id.replaceAll(/[^\w-]/g, () => '');

/** The labels that stay: every n-th counted from the last, n the smallest step that keeps at most `most`. */
export function spread(count: number, most: number): number[] {
  const step = Math.floor((count - 1) / most) + 1;
  const kept: number[] = [];
  for (let index = count - 1; index >= 0; index -= step) kept.unshift(index);
  return kept;
}

/** Whether a bar carries its value: all do, until there are many; then the current and the highest. */
export function showsValue(bars: { value: number; current?: boolean }[], index: number): boolean {
  if (bars.length <= MANY_BARS) return true;
  const highest = Math.max(...bars.map((bar) => bar.value));
  return bars[index]?.current === true || index === bars.findIndex((bar) => bar.value === highest);
}

/** Where a readout sits against its place: it keeps inside the plot at either end. */
export const anchorOf = (place: number): 'start' | 'middle' | 'end' =>
  place < 0.2 ? 'start' : place > 0.8 ? 'end' : 'middle';

/** The width shares of the parts of a whole, in percent; a whole of 0 gives every part 0. */
export function shares(values: number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  return values.map((value) => (total > 0 ? (value / total) * 100 : 0));
}
