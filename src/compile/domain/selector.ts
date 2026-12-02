// A selector of the source as data: what each of its alternatives asks of an element.

export type Alternative = { tag: string | null; attributes: string[]; classes: string[] };

/** A selector's alternatives; `:not(…)` is left out. */
export function alternatives(selector: string): Alternative[] {
  return selector
    .replace(/:not\([^)]*\)/g, '')
    .split(',')
    .map((one) => one.trim())
    .filter((one) => one !== '')
    .map((one) => ({
      tag: /^[A-Za-z][\w-]*/.exec(one)?.[0].toLowerCase() ?? null,
      attributes: [...one.matchAll(/\[([\w-]+)[^\]]*\]/g)].map((found) =>
        (found[1] ?? '').toLowerCase(),
      ),
      classes: [...one.matchAll(/\.([\w-]+)/g)].map((found) => found[1] ?? ''),
    }));
}

/** How much the alternative that fits an element asks of it; 0 when none fits. */
export function fit(
  selector: string,
  tag: string,
  attributes: string[],
  classes: string[],
): number {
  const has = new Set(attributes.map((name) => name.toLowerCase()));
  let best = 0;
  for (const one of alternatives(selector)) {
    if (one.tag === null && one.attributes.length === 0 && one.classes.length === 0) continue;
    if (one.tag !== null && one.tag !== tag.toLowerCase()) continue;
    if (!one.attributes.every((name) => has.has(name))) continue;
    if (!one.classes.every((name) => classes.includes(name))) continue;
    best = Math.max(best, (one.tag === null ? 0 : 1) + one.attributes.length + one.classes.length);
  }
  return best;
}
