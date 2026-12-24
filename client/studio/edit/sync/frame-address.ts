// The addresses only the editor's live loop (`live-frame.ts`) works with: the page's own, and the
// one the studio serves its frame at after a restart. A card's address for a build is
// `live/swap/frame-address.ts`.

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
