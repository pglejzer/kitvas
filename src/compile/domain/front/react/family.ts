// Families by name: a part's parent and the chain of parents a part stands in.

/** The proper prefixes of `name` that a capital letter follows, longest first. */
function prefixes(name: string): string[] {
  const found: string[] = [];
  for (let i = name.length - 1; i > 0; i--) {
    const c = name.charAt(i);
    if (c >= 'A' && c <= 'Z') found.push(name.slice(0, i));
  }
  return found;
}

/**
 * The parent of `name`: none for a provider; else the longest other name that is such a prefix;
 * else the longest `<P>Root` other than `name` where `P` is such a prefix.
 */
export function nameParent(name: string, names: readonly string[]): string | undefined {
  if (name.endsWith('Provider')) return undefined;
  const own = prefixes(name);
  return (
    own.find((prefix) => names.includes(prefix)) ??
    own.map((prefix) => `${prefix}Root`).find((root) => root !== name && names.includes(root))
  );
}

/** The family of `name`: its outermost parent, or itself when it has none. */
export function familyOf(name: string, names: readonly string[]): string {
  return nameChain(name, names).find((one) => !one.endsWith('Provider')) ?? name;
}

/** `name` in the plural when that is a kit name too: the list its part stands in. */
export function pluralTwin(name: string, names: readonly string[]): string | undefined {
  const twin = `${name}s`;
  return names.includes(twin) ? twin : undefined;
}

/**
 * The parents of `name`, outermost first, after the outermost one's `<R>Provider` when it exists
 * (`name`'s own when it has no parent). A `<P>Root` whose `P` is a kit name stands at `P`'s level:
 * `P`'s chain, without `P`.
 */
export function nameChain(name: string, names: readonly string[]): string[] {
  const base = name.endsWith('Root') ? name.slice(0, -'Root'.length) : '';
  if (base !== '' && names.includes(base)) return nameChain(base, names);
  const chain: string[] = [];
  for (
    let parent = nameParent(name, names);
    parent !== undefined;
    parent = nameParent(parent, names)
  ) {
    chain.unshift(parent);
  }
  const provider = `${chain[0] ?? name}Provider`;
  return names.includes(provider) ? [provider, ...chain] : chain;
}
