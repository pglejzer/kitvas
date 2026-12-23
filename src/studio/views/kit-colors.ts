// The few colours that stand for a kit on its card, picked from its tokens: a lead colour, strong
// colours of other hues, then the darkest grey and one light grey.

import { type FlatToken, formatTokenValue } from '../../kit/index.ts';

type ColorToken = Extract<FlatToken, { type: 'color' }>;

const LEAD = /primary|accent|brand|interactive/i;
const HUES = 5;

/** The largest channel minus the smallest. */
const spread = ({ value: { components } }: ColorToken): number =>
  Math.max(...components) - Math.min(...components);

const sum = ({ value: { components } }: ColorToken): number =>
  components[0] + components[1] + components[2];

/** In degrees; only for a colour with a spread. */
function hueOf({ value: { components } }: ColorToken): number {
  const [r, g, b] = components;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const sixth = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (sixth * 60 + 360) % 360;
}

function hueGap(a: ColorToken, b: ColorToken): number {
  const gap = Math.abs(hueOf(a) - hueOf(b));
  return Math.min(gap, 360 - gap);
}

/** At most seven CSS values, the same for the same tokens. */
export function kitColors(tokens: readonly FlatToken[]): string[] {
  const opaque = tokens.filter(
    (token): token is ColorToken => token.type === 'color' && (token.value.alpha ?? 1) === 1,
  );
  const strong = opaque
    .filter((token) => spread(token) > 0.35)
    .sort((a, b) => spread(b) - spread(a));
  const lead = strong.find((token) => LEAD.test(token.path.join('.')));
  const taken = lead === undefined ? [] : [lead];
  for (const token of strong) {
    if (taken.length === HUES) break;
    if (taken.every((other) => hueGap(other, token) > 32)) taken.push(token);
  }
  const greys = opaque.filter((token) => spread(token) < 0.15);
  const dark = greys.toSorted((a, b) => sum(a) - sum(b))[0];
  const light = greys.find((token) => token.value.components.every((c) => c >= 0.8 && c <= 0.96));
  const picked = [...taken, dark, light].flatMap((token) =>
    token === undefined ? [] : [formatTokenValue(token)],
  );
  return [...new Set(picked)];
}
