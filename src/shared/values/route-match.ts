// What an address of a flow looks like, and which route an address in a page leads to. No package
// is imported: the player's and the editor's page scripts take this file too.

/** `/`, `/orders`, `/orders/:id`. */
export const ROUTE_PATH = /^\/$|^(?:\/(?:[A-Za-z0-9._~-]+|:[A-Za-z][A-Za-z0-9_]*))+$/;

/** The address without its `?…` and `#…`. */
export const cutAddress = (href: string): string => href.split(/[?#]/, 1)[0] ?? '';

/**
 * The route an address in a page leads to: `?…` and `#…` left out, a fixed part wins over a
 * `:name`.
 */
export function matchRoute<T extends { path: string }>(
  routes: readonly T[],
  href: string,
): T | null {
  const wanted = cutAddress(href).split('/');
  let best: T | null = null;
  // One digit for each part, `1` for a fixed one: of two matches the greater wins.
  let rank = '';
  for (const route of routes) {
    const parts = route.path.split('/');
    const matches =
      parts.length === wanted.length &&
      parts.every((part, at) => (part.startsWith(':') ? wanted[at] !== '' : part === wanted[at]));
    if (!matches) continue;
    const own = parts.map((part) => (part.startsWith(':') ? '0' : '1')).join('');
    if (own > rank) {
      best = route;
      rank = own;
    }
  }
  return best;
}
