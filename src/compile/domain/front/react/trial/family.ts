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

/** The name whose level `name` stands at: `P` for a `<P>Root` whose `P` is a kit name, else itself. */
export function levelOf(name: string, names: readonly string[]): string {
  const base = name.replace(/Root$/, () => '');
  return names.includes(base) ? base : name;
}

/**
 * The other names `name` may be a part of, beside its `nameParent`, which may be a sibling by the
 * start of its name: each such prefix that is a kit name, longest first, and the plural of each. None
 * for a provider; a `<P>Root` whose `P` is a kit name has those of `P`.
 */
export function otherParents(name: string, names: readonly string[]): string[] {
  if (name.endsWith('Provider')) return [];
  const level = levelOf(name, names);
  const parent = nameParent(level, names);
  return prefixes(level)
    .flatMap((prefix) => [prefix, `${prefix}s`])
    .filter((other) => other !== parent && names.includes(other));
}

/**
 * The chains of the parts named after `name` (for a `<P>Root` whose `P` is a kit name, after `P`):
 * each part's name chain and the part, without `name` and `P`, inside the plural twin's chain when
 * there is one. A list is often named after the item it holds.
 */
export function childChains(name: string, names: readonly string[]): string[][] {
  const own = levelOf(name, names);
  const twin = pluralTwin(own, names);
  const around = twin === undefined ? [] : [...nameChain(twin, names), twin];
  return names
    .filter((n) => n !== name && n.startsWith(own) && /^[A-Z]/.test(n.slice(own.length)))
    .map((child) => [
      ...around,
      ...nameChain(child, names).filter((n) => n !== own && n !== name),
      child,
    ]);
}

/**
 * The parents of `name`, outermost first, after the outermost one's `<R>Provider` when it exists
 * (`name`'s own when it has no parent); a `<P>RootProvider` is none: it is given from outside what a
 * `<P>Root` makes itself, and stands in its place. A `<P>Root` whose `P` is a kit name stands at
 * `P`'s level: `P`'s chain, without `P`.
 */
export function nameChain(name: string, names: readonly string[]): string[] {
  const level = levelOf(name, names);
  if (level !== name) return nameChain(level, names);
  const chain: string[] = [];
  for (
    let parent = nameParent(name, names);
    parent !== undefined;
    parent = nameParent(parent, names)
  ) {
    chain.unshift(parent);
  }
  const provider = `${chain[0] ?? name}Provider`;
  return names.includes(provider) && !provider.endsWith('RootProvider')
    ? [provider, ...chain]
    : chain;
}
