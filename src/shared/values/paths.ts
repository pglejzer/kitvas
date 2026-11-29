// Index-path helpers shared by `src/` and `client/`. Package-free: imports nothing.

/**
 * A path is a copy's place in each `.map` list around an element, outer first: at most this many
 * lists deep, each place from 0 to `MAX_LIST_PLACE`.
 */
export const MAX_LIST_DEPTH = 8;
export const MAX_LIST_PLACE = 10_000;

/** Two index paths hold the same indexes in the same order. */
export function samePath(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((index, at) => index === b[at]);
}
