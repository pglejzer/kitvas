// What a kit lacks of a scale, from what its drawn examples use: the spacing, sizes of type, radii
// and shadows counted by value (`style-counts.ts`) and the kit's own tokens give the tokens to
// propose, as DTCG groups to lay in the project's token file (`kit scale`).

import { SIZE_KINDS } from '../code/styles.ts';
import { readShadows } from '../page/layer-parse.ts';
import type { StyleCounts } from './style-counts.ts';

export type ScaleGroup = {
  group: 'space' | 'fontSize' | 'radius' | 'shadow';
  /** The kit's tokens of this kind. */
  has: number;
  /** What the examples use, most used first. */
  used: { value: string; count: number }[];
};

/** A value counts only when it is used at least this many times. */
const MIN_USES = 3;
const SPACE_MAX = 8;
const TYPE_MAX = 8;
const RADIUS_MAX = 3;
const SHADOW_MAX = 3;
/** Names by size, by how many values are taken. */
const NAMES: readonly (readonly string[])[] = [[], ['md'], ['sm', 'lg'], ['sm', 'md', 'lg']];

type Step = { at: number; count: number };

/** The whole px of `12px`; null for any other value. */
const pxOf = (value: string): number | null => {
  const found = /^(\d*\.?\d+)px$/.exec(value);
  return found?.[1] === undefined ? null : Math.round(Number(found[1]));
};

/** The values within `min` to `max` px, summed by whole px, used often enough, most used first. */
function steps(used: StyleCounts['spacing'], min: number, max: number): Step[] {
  const by = new Map<number, number>();
  for (const { value, count } of used) {
    const at = pxOf(value);
    if (at !== null && at >= min && at <= max) by.set(at, (by.get(at) ?? 0) + count);
  }
  return Array.from(by, ([at, count]) => ({ at, count }))
    .filter((step) => step.count >= MIN_USES)
    .sort((a, b) => b.count - a.count || a.at - b.at);
}

/** From the most used down: a value is skipped when a taken one lies within a quarter of it. */
function spread(sorted: readonly Step[], max: number): number[] {
  const taken: number[] = [];
  for (const { at } of sorted) {
    if (taken.length === max) break;
    if (taken.some((other) => Math.abs(other - at) <= at / 4)) continue;
    taken.push(at);
  }
  return taken.sort((a, b) => a - b);
}

const dimension = (value: number) => ({ value, unit: 'px' });

/** `#rrggbb` or `#rrggbbaa` as a DTCG colour. */
function colour(hex: string) {
  const channel = (at: number): number =>
    Math.round((Number.parseInt(hex.slice(at, at + 2), 16) / 255) * 1e4) / 1e4;
  return {
    colorSpace: 'srgb',
    components: [channel(1), channel(3), channel(5)],
    ...(hex.length > 7 ? { alpha: channel(7) } : {}),
    hex: hex.slice(0, 7),
  };
}

/** The shadow as the page wrote it, as DTCG layers, and the blur of its widest layer. */
function shadowOf(css: string) {
  const layers = readShadows(css);
  return {
    blur: Math.max(0, ...layers.map((layer) => layer.blur)),
    layers: layers.map((layer) => ({
      color: colour(layer.colour),
      offsetX: dimension(layer.x),
      offsetY: dimension(layer.y),
      blur: dimension(layer.blur),
      spread: dimension(layer.spread),
      ...(layer.inset ? { inset: true } : {}),
    })),
  };
}

/** The dimension group of steps named `x1`, `x2`, … in the order given. */
function numbered(values: readonly number[]) {
  return {
    $type: 'dimension',
    ...Object.fromEntries(values.map((at, index) => [`x${index + 1}`, { $value: dimension(at) }])),
  };
}

/** `{ <name>: { $value } }` of the values, named by size. */
function named<T>(values: readonly T[], value: (item: T) => unknown): Record<string, unknown> {
  const names = NAMES[values.length] ?? [];
  return Object.fromEntries(values.map((item, at) => [names[at] ?? '', { $value: value(item) }]));
}

export function proposeScale(
  counts: StyleCounts,
  /** The kit's tokens, each by its `--kit-*` name, which is what the kinds are told by. */
  tokens: readonly { name: string; type: string }[],
): { groups: ScaleGroup[]; tokens: Record<string, unknown> } {
  const [spaceKind, radiusKind, typeKind] = SIZE_KINDS;
  // Never a colour: the word `background` holds `round`.
  const matching = (kind: RegExp): number =>
    tokens.filter((one) => one.type !== 'color' && kind.test(one.name)).length;
  const has = {
    space: matching(spaceKind.token),
    fontSize: matching(typeKind.token),
    radius: matching(radiusKind.token),
    shadow: tokens.filter((one) => one.type === 'shadow').length,
  };
  const groups: ScaleGroup[] = [
    { group: 'space', has: has.space, used: counts.spacing },
    { group: 'fontSize', has: has.fontSize, used: counts.sizes },
    { group: 'radius', has: has.radius, used: counts.radii },
    { group: 'shadow', has: has.shadow, used: counts.shadows },
  ];
  const proposal: Record<string, unknown> = {};

  const space =
    has.space < spaceKind.least ? spread(steps(counts.spacing, 2, Infinity), SPACE_MAX) : [];
  if (space.length > 0) proposal.space = numbered(space);
  // Not through `spread`: 12, 14 and 16 px are three steps of type.
  const sizes =
    has.fontSize < typeKind.least
      ? steps(counts.sizes, 10, Infinity)
          .slice(0, TYPE_MAX)
          .map((step) => step.at)
          .sort((a, b) => a - b)
      : [];
  if (sizes.length > 0) proposal.fontSize = numbered(sizes);
  const radii = has.radius < radiusKind.least ? spread(steps(counts.radii, 1, 48), RADIUS_MAX) : [];
  if (radii.length > 0) proposal.radius = { $type: 'dimension', ...named(radii, dimension) };

  const shadows =
    has.shadow === 0
      ? counts.shadows
          .filter((one) => one.count >= MIN_USES)
          .map((one) => shadowOf(one.value))
          .filter((one) => one.layers.length > 0)
          .slice(0, SHADOW_MAX)
          .sort((a, b) => a.blur - b.blur)
      : [];
  if (shadows.length > 0)
    proposal.shadow = { $type: 'shadow', ...named(shadows, (one) => one.layers) };

  return { groups, tokens: proposal };
}
