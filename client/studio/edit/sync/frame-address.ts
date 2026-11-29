// The addresses of a draft's frames and pages that the live loop (`live-frame.ts`) works with.

import { OPTION_PARAM } from '../../../../src/shared/values/options.ts';
import { type Scroll, withScroll } from '../../../channel/protocol.ts';

/** `/f/<key>/<slug>/v<n>/html/index.html`: the address of a draft's frame (src/studio/frame). */
const FRAME_PATH = /^(\/f\/[^/]+\/[^/]+\/)v[1-9][0-9]{0,5}(\/.*)$/;

/**
 * The frame's address for `version`, from the address it has now: the same origin, key and
 * channel, the state the page shows, and a fresh `live` number so that the same version loads
 * again. With `page` (the studio page's address) it also names the option values that page shows
 * (`opt-<id>`), in place of the ones the frame was first loaded with, so the new document opens in
 * the chosen theme at once. `undefined` for an address that is no draft frame's.
 */
export function frameAddress(
  current: string,
  next: { version: number; state: string | undefined; live: number; page?: string },
): string | undefined {
  let url: URL;
  try {
    url = new URL(current);
  } catch {
    return undefined;
  }
  const match = FRAME_PATH.exec(url.pathname);
  if (!match) return undefined;
  url.pathname = `${match[1] ?? ''}v${next.version}${match[2] ?? ''}`;
  if (next.state) url.searchParams.set('state', next.state);
  if (next.page !== undefined) {
    const option = (name: string): boolean => name.startsWith(OPTION_PARAM);
    for (const name of [...url.searchParams.keys()].filter(option)) url.searchParams.delete(name);
    for (const [name, value] of new URL(next.page).searchParams) {
      if (option(name)) url.searchParams.set(name, value);
    }
  }
  url.searchParams.set('live', String(next.live));
  return url.href;
}

/**
 * Whether the frame at `current` already shows the page `next` names: the same origin, key, draft
 * and version, whatever their queries and channels say. Only then can it take a build in place.
 */
export function samePage(current: string, next: string): boolean {
  try {
    const from = new URL(current);
    const to = new URL(next);
    return from.origin === to.origin && from.pathname === to.pathname;
  } catch {
    return false;
  }
}

/** The page's address with `version` in it; the same when it names none (it shows the latest). */
export function pageAddress(current: string, version: number): string {
  const url = new URL(current);
  if (!url.searchParams.has('version')) return current;
  url.searchParams.set('version', String(version));
  return url.href;
}

/**
 * The frame address the studio serves now, with the channel the page and the frame already talk
 * on (the end of `current`). `undefined` when either is no address.
 */
export function withHashOf(served: string, current: string): string | undefined {
  try {
    const url = new URL(served);
    url.hash = new URL(current).hash;
    return url.href;
  } catch {
    return undefined;
  }
}

/**
 * `address` with the frame hash's scroll set to `scroll`, so a page loaded again opens there. The
 * same address when its hash is no frame hash.
 */
export function withScrollAt(address: string, scroll: Scroll): string {
  try {
    const url = new URL(address);
    url.hash = withScroll(url.hash, scroll);
    return url.href;
  } catch {
    return address;
  }
}
