export type SplitDirection = 'row' | 'column';
export type SplitLimits = { min: number; max: number };

const clamp = (size: number, { min, max }: SplitLimits): number =>
  Math.min(max, Math.max(min, size));

/** The size of the first pane, in per cent, after a key on the line; `undefined` for any other key. */
export function sizeByKey(
  size: number,
  key: string,
  shift: boolean,
  direction: SplitDirection,
  limits: SplitLimits,
): number | undefined {
  const step = shift ? 10 : 2;
  const [less, more] = direction === 'row' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
  if (key === less) return clamp(size - step, limits);
  if (key === more) return clamp(size + step, limits);
  if (key === 'Home') return limits.min;
  if (key === 'End') return limits.max;
  return undefined;
}

/** The per cent of a box that lies before the pointer, to a tenth. */
export const shareAt = (at: number, start: number, length: number, limits: SplitLimits): number =>
  clamp(Math.round(((at - start) / length) * 1000) / 10, limits);
