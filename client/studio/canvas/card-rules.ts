// The rules of the width cards (spec 4c, goal 4; plan 16, task B), pure so they are tested without
// a DOM: how many cards the address asks for, which preset widths stand beside the card of the
// width shown, and the address of a new card's frame. The card counts and the widths beside are
// the server's own (`CARD_COUNTS` and `extraWidths` of `src/studio/views/widths.ts`, ADR 0080).

import type { Thing } from '../../../src/shared/values/board.ts';
import { CARD_COUNTS, type CardCount } from '../../../src/studio/views/widths.ts';
import { frameHash, readHash } from '../../channel/protocol.ts';

export { type CardCount, extraWidths } from '../../../src/studio/views/widths.ts';

/** `?cards=` as the page address writes it: 1, 2 or 3; one card for anything else. */
export function parseCards(text: string | null | undefined): CardCount {
  const asked = Number(text);
  return CARD_COUNTS.find((count) => count === asked) ?? 1;
}

/** The address with `cards` in it; one card names none. Everything else stays. */
export function cardsAddress(href: string, count: CardCount): string {
  const url = new URL(href);
  if (count === 1) url.searchParams.delete('cards');
  else url.searchParams.set('cards', String(count));
  return url.href;
}

/** A channel id from random bytes, in the form the frame reads (`base64url`, 16 to 64 chars). */
export function channelOf(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * The frame address of a new card: the address of the card beside it (the same version and frame
 * key), the state the page shows, and the card's own channel. `undefined` when `from` is no
 * framed address, so no card is made from it. The card beside it may carry a scroll in its hash
 * (a frame loaded again keeps its place); the new card starts at its top.
 */
export function cardAddress(
  from: string,
  channel: string,
  state: string | undefined,
): string | undefined {
  let url: URL;
  try {
    url = new URL(from);
  } catch {
    return undefined;
  }
  const link = readHash(url.hash);
  if (link === undefined || !/^[A-Za-z0-9_-]{16,64}$/.test(channel)) return undefined;
  if (state) url.searchParams.set('state', state);
  url.hash = frameHash(channel, link.studioPort);
  return url.href;
}

/**
 * The frame address of a thing of the board (plan 30, C5): the card's address on the thing's own
 * channel, asking for that one thing, the width of its box, whether the box hugs what it holds,
 * and the element it stands in its ancestors (`held`). `undefined` as for `cardAddress`.
 */
export function thingAddress(
  from: string,
  channel: string,
  { name, box, fit, held }: Pick<Thing, 'name' | 'box' | 'fit' | 'held'>,
): string | undefined {
  const card = cardAddress(from, channel, undefined);
  if (card === undefined) return undefined;
  const url = new URL(card);
  url.searchParams.set('thing', name);
  url.searchParams.set('box', String(box));
  if (fit) url.searchParams.set('fit', '1');
  if (held !== undefined) url.searchParams.set('held', held);
  return url.href;
}

/** A rectangle on the page, as `getBoundingClientRect` gives it. */
export type PageRect = { left: number; top: number; right: number; bottom: number };

/** The first of `cards` whose rectangle holds `point`; `undefined` over none of them. */
export function cardAt<T>(
  cards: readonly T[],
  rectOf: (card: T) => PageRect,
  point: { x: number; y: number },
): T | undefined {
  return cards.find((card) => {
    const rect = rectOf(card);
    return (
      point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
    );
  });
}
