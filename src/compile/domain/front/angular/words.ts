// Pairing by the words of names, where the package's code does not say what goes with what: the
// part an app writes inside a definition, the definition of the cells a row draws, and the outlet a
// row is drawn in. `headerRowOutlet`, `wd-header-row` and `header_row` share the words `header` and
// `row`.

/** The words of a name, in lower case. */
const wordsOf = (name: string): string[] =>
  name
    .replace(/([a-z0-9])([A-Z])/g, (_all, a: string, b: string) => `${a} ${b}`)
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter((word) => word !== '');

/** True when the words `inner` stand in `outer`, one after another. */
function standsIn(inner: string[], outer: string[]): boolean {
  for (let at = 0; inner.length > 0 && at + inner.length <= outer.length; at += 1)
    if (inner.every((word, step) => outer[at + step] === word)) return true;
  return false;
}

/**
 * Of `items`, the one whose name's words stand in the words of `name`, one after another: of
 * several, the one of the most words. Undefined when none does.
 */
export function heldIn<T>(
  name: string,
  items: readonly T[],
  nameOf: (item: T) => string,
): T | undefined {
  const words = wordsOf(name);
  let best: { item: T; count: number } | undefined;
  for (const item of items) {
    const own = wordsOf(nameOf(item));
    if (standsIn(own, words) && own.length > (best?.count ?? 0)) best = { item, count: own.length };
  }
  return best?.item;
}

/**
 * Of `items`, the one whose name shares the most words with `name`: of several, the one of the
 * fewest words. Undefined when none shares a word.
 */
export function nearest<T>(
  name: string,
  items: readonly T[],
  nameOf: (item: T) => string,
): T | undefined {
  const words = new Set(wordsOf(name));
  let best: { item: T; shared: number; count: number } | undefined;
  for (const item of items) {
    const own = new Set(wordsOf(nameOf(item)));
    const shared = [...own].filter((word) => words.has(word)).length;
    const nearer =
      best === undefined ||
      shared > best.shared ||
      (shared === best.shared && own.size < best.count);
    if (shared > 0 && nearer) best = { item, shared, count: own.size };
  }
  return best?.item;
}
