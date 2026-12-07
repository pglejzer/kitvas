// A selector of the source as data: what each of its alternatives asks of an element.

/** `values`: the value an alternative asks of an attribute (`[kind="note"]`), by the attribute. */
export type Alternative = {
  tag: string | null;
  attributes: string[];
  values: Record<string, string>;
  classes: string[];
};

/** A selector's alternatives; `:not(…)` is left out. */
export function alternatives(selector: string): Alternative[] {
  return selector
    .replace(/:not\([^)]*\)/g, '')
    .split(',')
    .map((one) => one.trim())
    .filter((one) => one !== '')
    .map((one) => {
      const asked = [...one.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?[^\]]*\]/g)];
      return {
        tag: /^[A-Za-z][\w-]*/.exec(one)?.[0].toLowerCase() ?? null,
        attributes: asked.map((found) => (found[1] ?? '').toLowerCase()),
        values: Object.fromEntries(
          asked.flatMap(([, name = '', value]) =>
            value === undefined ? [] : [[name.toLowerCase(), value]],
          ),
        ),
        classes: [...one.matchAll(/\.([\w-]+)/g)].map((found) => found[1] ?? ''),
      };
    });
}

/**
 * How much the alternative that fits an element asks of it; 0 when none fits. `held` is the value
 * of each plain attribute of the element whose value is known: an alternative that asks another
 * value of one does not fit, and one that asks a value of an attribute with no known value does.
 */
export function fit(
  selector: string,
  tag: string,
  attributes: string[],
  classes: string[],
  held: Readonly<Record<string, string>> = {},
): number {
  const has = new Set(attributes.map((name) => name.toLowerCase()));
  const known = new Map(Object.entries(held).map(([name, value]) => [name.toLowerCase(), value]));
  let best = 0;
  for (const one of alternatives(selector)) {
    if (one.tag === null && one.attributes.length === 0 && one.classes.length === 0) continue;
    if (one.tag !== null && one.tag !== tag.toLowerCase()) continue;
    if (!one.attributes.every((name) => has.has(name))) continue;
    if (Object.entries(one.values).some(([name, value]) => (known.get(name) ?? value) !== value))
      continue;
    if (!one.classes.every((name) => classes.includes(name))) continue;
    best = Math.max(best, (one.tag === null ? 0 : 1) + one.attributes.length + one.classes.length);
  }
  return best;
}
