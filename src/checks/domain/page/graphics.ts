// How much of a graphic stands out from what is behind it, from three shots of its box (the
// `graphics` pass): as it is, with the graphic hidden, and with it drawn inverted.

import { contrastRatio, type Rgba } from '../../../shared/index.ts';
import type { Pixels } from '../kit/look-score.ts';

/** The pixel at `at` differs in some channel between the two shots. */
function differs(one: Pixels, two: Pixels, at: number): boolean {
  for (let channel = 0; channel < 3; channel += 1) {
    if (one.data[at * 4 + channel] !== two.data[at * 4 + channel]) return true;
  }
  return false;
}

/**
 * Where the graphic is opaque its inverted shot is the negative of the shown one: each channel of
 * the two sums to 255, within `opaque` over the three. A soft edge blends with the backdrop and
 * does not.
 */
function isOpaque(shown: Pixels, inverted: Pixels, at: number, opaque: number): boolean {
  let error = 0;
  for (let channel = 0; channel < 3; channel += 1) {
    const offset = at * 4 + channel;
    error += Math.abs((shown.data[offset] ?? 0) + (inverted.data[offset] ?? 0) - 255);
  }
  return error <= opaque;
}

function colourAt(pixels: Pixels, at: number): Rgba {
  const channel = (offset: number): number => pixels.data[at * 4 + offset] ?? 0;
  return { r: channel(0), g: channel(1), b: channel(2), a: 1 };
}

/**
 * `covered`: the pixels the graphic draws fully, those that change when it is hidden or inverted
 * (the inverted shot finds a graphic painted in its backdrop's own colour) and where it is opaque.
 * `share`: of those, the part whose contrast between the graphic and the backdrop under it is below
 * `ratio`; 0 when none. A graphic that covers `fill` of its box or more is a picture: nothing.
 */
export function graphicShare(
  shown: Pixels,
  bare: Pixels,
  inverted: Pixels,
  { ratio, opaque, fill }: { ratio: number; opaque: number; fill: number },
): { covered: number; share: number } {
  let covered = 0;
  let faint = 0;
  for (let at = 0; at < shown.width * shown.height; at += 1) {
    if (!differs(shown, bare, at) && !differs(inverted, bare, at)) continue;
    if (!isOpaque(shown, inverted, at, opaque)) continue;
    covered += 1;
    if (contrastRatio(colourAt(shown, at), colourAt(bare, at)) < ratio) faint += 1;
  }
  // A picture that draws its whole box is a picture, like a raster image: its alt text carries it.
  if (covered >= fill * shown.width * shown.height) return { covered: 0, share: 0 };
  return { covered, share: covered === 0 ? 0 : faint / covered };
}
